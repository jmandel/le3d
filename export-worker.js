import { dicom } from "./dicom";
onmessage = ({ data }) => {
  const zip = dicom(data);
  postMessage(zip, [zip.buffer]);
};
