import { launchImageLibrary } from 'react-native-image-picker';
import { fileFromAsset } from '../../state/api/owner';

// Photos are scaled down before they're sent: the server's proxy refuses any
// request over 1 MB (413), and a full-size phone photo is several MB. At
// 1080 px and 70% a photo is usually 150-300 KB, so a request with a cover
// and a logo, or a review's three photos, stays under the limit.
export const PHOTO_SIZE = { maxWidth: 1080, maxHeight: 1080, quality: 0.7 };
export const PHOTO_OPTIONS = { mediaType: 'photo', selectionLimit: 1, ...PHOTO_SIZE };
// A logo shows small.
export const LOGO_OPTIONS = { ...PHOTO_OPTIONS, maxWidth: 512, maxHeight: 512 };

// One photo from the library; null when the user cancels.
const pickImage = async (options = PHOTO_OPTIONS) => {
  const result = await launchImageLibrary(options);
  return fileFromAsset(result.assets?.[0]);
};

export default pickImage;
