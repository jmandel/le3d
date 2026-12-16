import { makeStudy } from "./imaging";
onmessage = ({ data }) => {
  try {
    const studies = makeStudy(data);
    postMessage(
      { studies },
      studies.flatMap((s) => s.frames.map((b) => b.buffer))
    );
  } catch (e) {
    postMessage({ error: e.message });
  }
};
