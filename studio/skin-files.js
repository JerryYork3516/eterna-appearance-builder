// Session-only maps. The editor never writes image bytes, filenames or paths
// to a resident recipe. A set replaces the six channels together or not at all.
const keys = [
  "FaceBareP1",
  "FaceBareRough",
  "FaceNormal",
  "BodyColorP1",
  "BodyRough",
  "BodyNormal",
];
async function decode(file, limit) {
  if (
    !file ||
    file.size > 48 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("请选择 JPG、PNG 或 WebP 贴图，每张不超过 48 MB。");
  const image = new Image();
  const src = URL.createObjectURL(file);
  try {
    image.src = src;
    await image.decode();
    if (
      image.width !== image.height ||
      image.width > limit ||
      image.width < 256
    )
      throw Error();
    return image;
  } catch {
    throw Error(
      "图片无法读取，请选择边长 256 至 " + limit + " 像素的正方形贴图。",
    );
  } finally {
    URL.revokeObjectURL(src);
  }
}
export function bindSkinFiles(api, onChange) {
  const get = (id) => document.getElementById(id);
  const menu = get("library"),
    files = get("maps"),
    pick = get("pick"),
    reset = get("resetSkin"),
    msg = get("skinStatus");
  const originals = keys.map((k) => api.tex[k].image);
  const limit = Math.min(4096, api.r.capabilities.maxTextureSize);
  get("showLibrary").onclick = () => menu.showModal();
  get("closeLibrary").onclick = () => menu.close();
  pick.onclick = () => files.click();
  function apply(images) {
    const custom = images !== originals;
    for (const [i, k] of keys.entries()) {
      const map = api.tex[k];
      // A replacement can have a different resolution from the stock texture.
      map.dispose();
      map.image = images[i];
      map.needsUpdate = true;
    }
    api.useStockSkin(!custom);
    reset.hidden = !custom;
    get("localBadge").hidden = !custom;
    msg.textContent = custom
      ? "本机皮肤已载入，仅本次打开有效。"
      : "正在使用内置皮肤。";
    onChange(custom);
    menu.close();
  }
  reset.onclick = () => apply(originals);
  files.onchange = async () => {
    const list = Array.from(files.files);
    files.value = "";
    if (!list.length) return;
    pick.disabled = reset.disabled = true;
    try {
      const ordered = keys.map((k) =>
        list.find((f) => f.name.replace(/\.[^.]+$/, "") === k),
      );
      if (list.length !== keys.length || ordered.includes(undefined))
        throw Error("请同时选中下列六张贴图，当前皮肤未更改。");
      msg.textContent = "正在本机读取…";
      const images = [];
      for (const file of ordered) images.push(await decode(file, limit));
      apply(images);
    } catch (e) {
      msg.textContent = e.message;
    } finally {
      pick.disabled = reset.disabled = false;
    }
  };
}
