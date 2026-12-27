# Stout Street and Whitmore Street

[Drive to the entrance](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.280595,174.777455&light=day&weather=dry&fast=1) · [Eight in-game views](stout-parking.jpg)

The three supplied street views show the rounded Ballance corner, the Stout entrance and lift shaft beside the mission, and the red office bays on Whitmore. The model retains the jewellery shop fascia visible in the photo. [Steph Lusted](https://stephlustedjewellery.com/pages/about) dates the showroom tenancy through June 2026.

- [Primeparking, 9 Stout Street](https://www.primeparking.co.nz/monthly-parking/wellington-parking/stout-street-car-park/). The operator confirms multi-level parking at Ballance Street. The internal ramps, levels, markings, parking stalls and two-way circulation are game design approximations. Enter beside the blue glass lift, turn left past the lift and left again up the ramp. Loop around the divider to climb another level. Reverse the route to descend.
- [Former Missions to Seamen](https://www.heritage.org.nz/list-details/3611/3611), 7 Stout Street. Gabled roof, central arch and paired side gables. Simplified masonry and rear treatment.
- [17–21 Whitmore Street](https://tommys.co.nz/listing/17-whitmore-street-wellington-central/). The five bays and ten upper window rows face Whitmore. Rear glazing and plant details are approximate.

Position check against Esri World Imagery at zoom 19, resampled at 5 px/m from Wellington city coordinates (50,-690). The parking corner, mission and office anchors are (67,-630), (112.85,-645.43) and (126.34,-616.84). The three local axes follow Stout at 36.67 degrees. The notch in the car park clears the office. Roof heights checked against LINZ / Wellington City Council 2025 DSM BQ31_10000_0204 (CC BY 4.0). Survey data resolves exterior levels only.

Run `node --test tests/nz-stout-parking.test.mjs` for block ownership, skyline, road grade, ramp support, headroom and a 4.9 m vehicle sampled with the collision solver from the entry to a roof space and back.
