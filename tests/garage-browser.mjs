// Reuse the actual navigation path in the wheel and wing checks. Returning
// from a trim editor restores its family dialog before another model opens.
import {carFamilyId} from '../src/js/presentation/hud/car-catalog.mjs';

export async function customizeHomeCar(page,id) {
  const modal = page.locator('#car-variants');
  const family = carFamilyId(id);
  if (await modal.isVisible()) {
    const custom = modal.locator('[data-variant-custom="'+id+'"]');
    if (await custom.isVisible()) return custom.click();
    await modal.locator('.variant-close').click();
  }
  // The title opens on the region hero. Cards only become interactive in the directory.
  if (!await page.locator('#home-cars').isVisible()) {
    await page.locator('.home-mode-nav [data-home-mode="garage"]').click();
    await page.locator('[data-hero="directory"]').click();
  }
  if (!family) return page.locator('[data-home-custom="'+id+'"]').click();
  await page.locator('#home-cars [data-car-family="'+family+'"]').click();
  await modal.locator('[data-variant-custom="'+id+'"]').click();
}
