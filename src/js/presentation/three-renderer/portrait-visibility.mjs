export function syncPortraitVisibility(root, stripesVisible, driverVisible) {
  root.traverse(o => {
    if (o.userData?.stripe) o.visible = stripesVisible;
    else if (o.userData?.driver) o.visible = driverVisible;
    else if (o.userData?.hideInHoodView && !o.userData?.busLiveryMark) o.visible = true;
  });
}
