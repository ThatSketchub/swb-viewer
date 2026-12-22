/** Files and pictures in the storage of the phone. */
import { unlessEmpty, type BlockCode, type BlockCodeTable } from "./block-code";

export const FILE_BLOCKS: BlockCodeTable = {
  fileutilread: ([path]) => unlessEmpty([path], `FileUtil.readFile(${path})`),
  fileutilwrite: ([text, path]) => unlessEmpty([text], `FileUtil.writeFile(${path}, ${text});`),
  fileutilcopy: ([from, to]) => unlessEmpty([from, to], `FileUtil.copyFile(${from}, ${to});`),
  fileutilmove: ([from, to]) => unlessEmpty([from, to], `FileUtil.moveFile(${from}, ${to});`),
  fileutildelete: ([path]) => unlessEmpty([path], `FileUtil.deleteFile(${path});`),
  fileutilisexist: ([path]) => unlessEmpty([path], `FileUtil.isExistFile(${path})`),
  fileutilmakedir: ([path]) => unlessEmpty([path], `FileUtil.makeDir(${path});`),
  fileutillistdir: ([path, list]) => unlessEmpty([path], `FileUtil.listDir(${path}, ${list});`),
  fileutilisdir: ([path]) => `FileUtil.isDirectory(${path})`,
  fileutilisfile: ([path]) => unlessEmpty([path], `FileUtil.isFile(${path})`),
  fileutillength: ([path]) => unlessEmpty([path], `FileUtil.getFileLength(${path})`),
  fileutilStartsWith: ([path, start]) => unlessEmpty([path], `${path}.startsWith(${start})`),
  fileutilEndsWith: ([path, end]) => unlessEmpty([path], `${path}.endsWith(${end})`),
  fileutilGetLastSegmentPath: ([path]) =>
    unlessEmpty([path], `Uri.parse(${path}).getLastPathSegment()`),

  getExternalStorageDir: "FileUtil.getExternalStorageDir()",
  getPackageDataDir: "FileUtil.getPackageDataDir(getApplicationContext())",
  getPublicDir: ([kind]) => `FileUtil.getPublicDir(Environment.${kind})`,

  getJpegRotate: ([path]) => unlessEmpty([path], `FileUtil.getJpegRotate(${path})`),
  resizeBitmapFileRetainRatio: changePicture("resizeBitmapFileRetainRatio", 1),
  resizeBitmapFileToSquare: changePicture("resizeBitmapFileToSquare", 1),
  resizeBitmapFileToCircle: changePicture("resizeBitmapFileToCircle", 0),
  resizeBitmapFileWithRoundedBorder: changePicture("resizeBitmapFileWithRoundedBorder", 1),
  cropBitmapFileFromCenter: ([from, to, width, height]) =>
    unlessEmpty(
      [from, to],
      `FileUtil.cropBitmapFileFromCenter(${from}, ${to}, ${height}, ${width});`,
    ),
  rotateBitmapFile: changePicture("rotateBitmapFile", 1),
  scaleBitmapFile: changePicture("scaleBitmapFile", 2),
  skewBitmapFile: changePicture("skewBitmapFile", 2),
  setBitmapFileColorFilter: changePicture("setBitmapFileColorFilter", 1),
  setBitmapFileBrightness: changePicture("setBitmapFileBrightness", 1),
  setBitmapFileContrast: changePicture("setBitmapFileContrast", 1),
};

/** Reads a picture, changes it and writes the result to another file. */
function changePicture(method: string, settingCount: 0 | 1 | 2): BlockCode {
  return (values) => {
    const [from, to] = values;
    const used = values.slice(0, 2 + settingCount).join(", ");
    return unlessEmpty([from, to], `FileUtil.${method}(${used});`);
  };
}
