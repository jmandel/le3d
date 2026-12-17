import { design } from "./forms";
import { renderSection } from "./fine";
onmessage = ({ data: s }) => {
  const bytes = renderSection(design(s.id, s.seed, s.density), s);
  postMessage(bytes, [bytes.buffer]);
};
