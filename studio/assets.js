// The standalone build embeds the same bytes as the network build.
const element = document.querySelector("#workshop-files");
const files = element && JSON.parse(element.textContent);
element?.remove();

export function imageURL(path) {
  if (!files) return path;
  if (!Object.hasOwn(files, path)) throw Error("Missing image " + path);
  return files[path];
}
export async function packet(key) {
  const path = "./actor/" + key + ".json";
  if (files) {
    if (!Object.hasOwn(files, path)) throw Error("Missing model " + key);
    return JSON.parse(files[path]);
  }
  const response = await fetch(path);
  if (!response.ok) throw Error(key + " " + response.status);
  return response.json();
}
