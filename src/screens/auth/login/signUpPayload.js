import { currentLanguage } from '../../../services/language';

// Body for POST /users/sign-up. `locale` sets the account's language from the
// start, so the first email (the verification code) already comes in the
// language the app is in. Only SignUpDto fields: the server rejects unknown ones.
export const signUpPayload = ({ email, password, firstName, lastName }) => ({
  email,
  password,
  first_name: firstName,
  last_name: lastName,
  locale: currentLanguage(),
});
