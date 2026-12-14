import {
  createElement, Play, RotateCcw, GraduationCap, SlidersHorizontal, Keyboard,
  House, LocateFixed, Plus, Minus, MapPin, Navigation, MapPinned, ChevronLeft, ChevronRight, ZoomIn, ZoomOut,
} from 'lucide';

export function wheelIcon(name){
  const svg=createElement({reset:RotateCcw,previous:ChevronLeft,next:ChevronRight,zoomIn:ZoomIn,zoomOut:ZoomOut}[name]);
  svg.setAttribute('aria-hidden','true');
  return svg;
}

export function installPauseIcons(root) {
  for (const [selector, glyph] of [
    ['[data-action="resume"]', Play], ['[data-action="restart"]', RotateCcw],
    ['[data-flyout-toggle="school"]', GraduationCap], ['[data-flyout-toggle="garage"]', SlidersHorizontal],
    ['[data-action="controls"]', Keyboard], ['[data-action="home"]', House],
    ['#bigmap-home', LocateFixed], ['#bigmap-plus', Plus], ['#bigmap-minus', Minus],
    ['#bigmap-go', MapPin], ['#bigmap-tp-nav', Navigation], ['#bigmap-tp-yes', MapPinned],
  ]) {
    const button=root.querySelector(selector);
    const svg=createElement(glyph);
    svg.setAttribute('aria-hidden','true');
    if(!button.textContent)button.setAttribute('aria-label',button.title);
    button.prepend(svg);
  }
}
