#!/usr/bin/env node
// ZCode 上只发布地形索引和解码器。默认的 npm run build 继续使用本地地图包。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {parseArgs} = require('node:util');

const ROOT = path.join(__dirname, '..');
const STAGE = 'stage-wellington-zcode';
const LIMIT = {zip: 200_000_000, expanded: 400_000_000, file: 25_000_000};

function checkSize(name, bytes, limit) {
  if (bytes > limit) throw Error(name + ' 共 ' + bytes + ' 字节，超过 ZCode 限制 ' + limit);
}

// Also count the HTML, worker, launcher, server and all nested route tiles.
function packStage(dir, archive) {
  let expanded = 0, largest = 0;
  const files = [];
  for (const name of fs.readdirSync(dir, {recursive:true}).sort()) {
    const stat = fs.lstatSync(path.join(dir, name));
    if (/^data\/(dem8|corr)(\/|$)/.test(name)) throw Error('ZCode 目录包含本地地形缓存 ' + name);
    if (stat.isDirectory()) continue;
    if (!stat.isFile()) throw Error('ZCode 目录中出现非常规文件 ' + name);
    checkSize(name, stat.size, LIMIT.file);
    largest = Math.max(largest, stat.size);
    expanded += stat.size;
    files.push(name);
  }
  checkSize('解压后', expanded, LIMIT.expanded);
  if (fs.existsSync(archive)) throw Error('需要全新 ZIP 路径');
  execFileSync('zip', ['-qX', archive, '-@'], {cwd:dir, input:files.join('\n') + '\n'});
  const zip = fs.statSync(archive).size;
  checkSize('部署 ZIP', zip, LIMIT.zip);
  execFileSync('unzip', ['-tq', archive]);
  return {files:files.length, expanded, largest, zip};
}

function buildStage(snapshot, out, {traffic = 'auto'} = {}) {
  const {buildWellingtonHdWeb} = require(path.join(snapshot, 'build.js'));
  const builder=path.join(snapshot,'tools/build-wellington-traffic.mjs');
  const residentRooms=fs.existsSync(builder);
  const compiler=path.join(snapshot,'tools/build-wellington-trips.mjs');
  const localTrips=residentRooms&&traffic!=='resident'&&fs.existsSync(compiler);
  if(!['auto','resident','trips'].includes(traffic)||traffic==='trips'&&!localTrips||traffic==='resident'&&!residentRooms)
    throw Error('该版本不支持指定的交通模式 '+traffic);
  // buildStage may also be called directly on a developer's source tree.
  // Never write a private graph into it, or copy that graph into a trips build.
  const scratch=localTrips?fs.mkdtempSync(path.join(tmpdir(),'wellington-trips-')):null;
  try {
    let tripRevision='',graph;
    if(localTrips){
      graph=path.join(scratch,'wellington-traffic.gz');
      execFileSync(process.execPath,[builder,graph],{stdio:'inherit'});
      tripRevision=createHash('sha256').update(process.env.BUILD_REV||'local')
        .update(fs.readFileSync(compiler)).update(fs.readFileSync(graph)).digest('hex').slice(0,16);
    }
    buildWellingtonHdWeb(out, false, {includeTerrainCache:false, compactRoutes:true,residentRooms,tripRevision});
    if(residentRooms){
      const modules=['relay.mjs','room.mjs'];
      if(!localTrips)modules.push('resident-traffic.mjs','resident-service.mjs');
      // The first resident release predates separately scheduled duties.
      if(!localTrips&&fs.existsSync(path.join(snapshot,'server/resident-schedule.mjs')))modules.push('resident-schedule.mjs');
      for(const name of modules)
        fs.copyFileSync(path.join(snapshot,'server',name),path.join(out,name));
      if(localTrips){
        const dir=path.join(out,'trips',tripRevision);
        execFileSync(process.execPath,[compiler,graph,dir],{stdio:'inherit'});
        require('esbuild').buildSync({entryPoints:[path.join(snapshot,'src/js/infrastructure/trip-worker.mjs')],
          bundle:true,minify:true,target:'es2022',outfile:path.join(dir,'worker.js')});
      }else execFileSync(process.execPath,[builder,path.join(out,'wellington-traffic.gz')],{stdio:'inherit'});
    }
  } finally {
    if(scratch)fs.rmSync(scratch,{recursive:true,force:true});
  }
  fs.copyFileSync(path.join(snapshot, 'server/static-server.mjs'), path.join(out, 'static-server.mjs'));
  const assets = path.join(snapshot, 'server/site');
  if (fs.existsSync(assets)) fs.cpSync(assets, out, {recursive:true});
  // Earlier --ref snapshots emit only static navigation tiles.
  if (fs.existsSync(path.join(out, 'nav-index.json'))) {
    for (const name of ['nz-nav-codec.mjs', 'nz-nav-worker.mjs'])
      fs.copyFileSync(path.join(snapshot, 'server', name), path.join(out, name));
  }
  fs.writeFileSync(path.join(out, 'start.sh'),
    '#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\n' + (residentRooms ? [
      'export NZ_ROAD_SERVER=1 RELAY_ROAD_ROOMS=1 RELAY_ROAD_CAPACITY=4',
      ...(localTrips?['unset RELAY_RESIDENT_GRAPH RELAY_RESIDENT_STATE']: [
        'export RELAY_RESIDENT_GRAPH="$PWD/wellington-traffic.gz"',
        'export RELAY_RESIDENT_STATE="${RELAY_RESIDENT_STATE:-${TMPDIR:-/tmp}/nz-wellington/traffic.json}"']),
      'exec node relay.mjs .',''
    ].join('\n') : 'exec node static-server.mjs\n'), {mode:0o755});
}

function main(args = process.argv.slice(2)) {
  const {values:{ref,traffic}} = parseArgs({args, options:{ref:{type:'string', default:'HEAD'},traffic:{type:'string',default:'auto'}}});
  const git = (...values) => execFileSync('git', values, {cwd:ROOT, encoding:'utf8'}).trim();
  const commit = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}');
  const [hash, time] = git('log', '-1', '--format=%h %ct', commit).split(' ');
  const site = path.join(ROOT, '.zcode-site');
  fs.mkdirSync(site, {recursive:true});
  const work = fs.mkdtempSync(path.join(site, '.nz-build-'));
  const snapshot = path.join(work, 'src'), tar = path.join(work, 'src.tar');
  const out = path.join(work, STAGE), stage = path.join(site, STAGE);
  const previous = path.join(work, 'previous');
  try {
    fs.mkdirSync(snapshot);
    git('archive', '--format=tar', '--output=' + tar, commit);
    execFileSync('tar', ['-xf', tar, '-C', snapshot]);
    for (const dir of ['maps', 'node_modules'])
      fs.symlinkSync(path.join(ROOT, dir), path.join(snapshot, dir), 'dir');
    process.env.BUILD_REV = hash;
    process.env.BUILD_TIME = time;
    buildStage(snapshot, out, {traffic});
    const stats = packStage(out, out + '.zip');

    // Both artifacts must be complete before replacing the last good build.
    if (fs.existsSync(stage)) fs.renameSync(stage, previous);
    try {
      fs.renameSync(out, stage);
      fs.renameSync(out + '.zip', stage + '.zip');
    } catch (error) {
      if (!fs.existsSync(out)) fs.renameSync(stage, out);
      if (fs.existsSync(previous)) fs.renameSync(previous, stage);
      throw error;
    }
    console.log('NZ ZCode', hash, stage + '.zip', stats, '剩余字节', LIMIT.zip - stats.zip);
    console.log('部署目录', stage);
  } finally {
    fs.rmSync(work, {recursive:true, force:true});
  }
}

if (require.main === module) main();
module.exports = {main, packStage, buildStage};
