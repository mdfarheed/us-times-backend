const multer = require('multer');
const ApiError = require('../utils/apiError');
const { UPLOAD } = require('../constants');

// Memory storage only: files are streamed to Cloudinary, never written to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD.MAX_SIZE, files: 10 },
  fileFilter: (req, file, cb) => {
    if (!UPLOAD.MIME.includes(file.mimetype)) return cb(ApiError.badRequest(`Unsupported file type: ${file.mimetype}`));
    cb(null, true);
  },
});

module.exports = { uploadSingle: upload.single('file'), uploadCsv: multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } }).single('file') };
