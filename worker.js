import { design, volume } from "./forms";
onmessage = ({ data: { id, seed, density } }) => {
  let bytes = volume(design(id, seed, density));
  postMessage(bytes, [bytes.buffer]);
};
