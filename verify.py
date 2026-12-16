"""Reconstruct all three directions of the Interference volume. Requires numpy and pydicom."""
import io,zipfile
from pathlib import Path
import numpy as np
import pydicom as dcm
from collections import defaultdict
def verify():
    stacks=defaultdict(list)
    uids=set()
    studies=set()
    with zipfile.ZipFile(Path('exports/Section-Studies-DICOM.zip')) as source:
        for path in sorted(source.namelist()):
            ds=dcm.dcmread(io.BytesIO(source.read(path)))
            assert ds.SOPInstanceUID==ds.file_meta.MediaStorageSOPInstanceUID
            assert ds.SOPInstanceUID not in uids
            uids.add(ds.SOPInstanceUID)
            assert ds.SOPClassUID==ds.file_meta.MediaStorageSOPClassUID=='1.2.840.10008.5.1.4.1.1.7'
            assert ds.file_meta.TransferSyntaxUID=='1.2.840.10008.1.2.1'
            assert ds.PatientID=='SECTIONS-ART-001'
            studies.add(ds.StudyInstanceUID)
            stack=stacks[ds.SeriesInstanceUID]
            assert ds.InstanceNumber==len(stack)+1
            assert ds.pixel_array.shape==(192,192,3)
            assert ds.PixelSpacing==[1,1] and ds.SliceThickness==1
            stack.append(ds)
    assert (len(studies),len(stacks),len(uids))==(4,6,1152)
    reconstructed=None
    frames=set()
    for stack in stacks.values():
        first=stack[0]
        assert len(stack)==192
        i,j=np.array(first.ImageOrientationPatient,dtype=int).reshape(2,3)
        k=np.cross(i,j)
        for n,ds in enumerate(stack):
            np.testing.assert_array_equal(np.array(first.ImagePositionPatient)+n*k,ds.ImagePositionPatient)
        print(first.SeriesDescription,'verified')
        if first.StudyDescription.endswith('Interference'):
            frames.add(first.FrameOfReferenceUID)
            grid=np.zeros((192,192,192,3),np.uint8)
            y,x=np.indices((192,192))
            for ds in stack:
                index=np.array(ds.ImagePositionPatient,dtype=int)+x[...,None]*i+y[...,None]*j
                grid[tuple(index.transpose(2,0,1))]=ds.pixel_array
            if reconstructed is not None: assert np.array_equal(grid,reconstructed)
            reconstructed=grid
    assert len(frames)==1
    print('All 1,152 images decoded. Three Interference reconstructions are identical.')
if __name__=='__main__':verify()
