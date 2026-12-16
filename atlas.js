import { pad, works } from "./forms";
export function atlas(shelf, thumbs, plates, choose) {
  shelf.className = "atlas";
  const label = ["Solid", "Contours", "Points", "X slab", "Y slab", "Z slab"];
  const cols = document.createElement("div");
  cols.className = "plate headings";
  for (const title of ["Section Studies", ...label]) {
    const t = document.createElement("div");
    t.textContent = title;
    cols.append(t);
  }
  shelf.append(cols);
  plates.forEach(({ images, cuts }, i) => {
    const row = document.createElement("div");
    row.className = "plate";
    const text = document.createElement("div");
    text.innerHTML =
      '<span class="eyebrow">' +
      pad(i + 1) +
      " / " +
      works[i][2] +
      "</span><h3>" +
      works[i][0] +
      "</h3>";
    row.append(text);
    [thumbs[i], ...images].forEach((src, j) => {
      const b = document.createElement("button"),
        img = new Image();
      img.src = src;
      img.alt = works[i][0] + " · " + label[j];
      b.title = img.alt;
      b.append(img);
      if (j >= 3) {
        const tag = document.createElement("span");
        tag.textContent =
          "XYZ"[j - 3] + " " + String(1 + cuts[j - 3]).padStart(3, "0");
        b.append(tag);
      }
      b.onclick = () =>
        choose(
          i,
          j < 3
            ? { style: j, show: false }
            : { axis: j - 3, depth: cuts[j - 3], mode: 1 }
        );
      row.append(b);
    });
    shelf.append(row);
  });
}
