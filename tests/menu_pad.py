"""Expected physical layouts, independent of the game's own mapping tables."""
import os

family = os.environ.get("PAD_FAMILY", "xbox")
layouts = {
    "xbox": ("Xbox Wireless Controller", 0, 1, ("A", "B", "X", "Y"), ("LB", "RB")),
    "ps5": ("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", 0, 1, ("×", "○", "□", "△"), ("L1", "R1")),
    "switch": ("Nintendo Switch Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)", 1, 0, ("B", "A", "Y", "X"), ("L", "R")),
}
device, confirm, back, labels, shoulders = layouts[family]


def install_pad(page):
    page.add_init_script("""
        window.pad={id:%r,index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
          buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
        // A press is observable through game.input only after the next input poll.
        Object.defineProperty(navigator,'getGamepads',{value:()=>[structuredClone(pad)]});
    """ % device)
    print("Testing", device)
