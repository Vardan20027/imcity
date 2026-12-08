import {
  useChangePasswordMutation,
  useUpdateProfileImageMutation,
  useUpdateProfileMutation,
} from '../../../state/api';
import { normalizeError } from '../../../state/api/errors';

// Every call resolves to { ok, data, error } and never throws. `error` is the
// normalized { status, message, fields }; the requests are silent, so the
// screen that made the call is the only place an error shows.
const settle = async request => {
  try {
    return { ok: true, data: await request.unwrap(), error: null };
  } catch (error) {
    return { ok: false, data: undefined, error: normalizeError(error) };
  }
};

function useContainer() {
  const [changePassword] = useChangePasswordMutation();
  const [saveProfile] = useUpdateProfileMutation();
  const [saveProfileImage] = useUpdateProfileImageMutation();

  const handleChangePassword = payload => settle(changePassword(payload));
  const handleUpdateProfile = payload => settle(saveProfile(payload));
  const handleUpdateProfileImage = image => settle(saveProfileImage(image));

  return { handleChangePassword, handleUpdateProfile, handleUpdateProfileImage };
}

export { useContainer };
