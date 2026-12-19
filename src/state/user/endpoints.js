import endpoint from '../../utils/endpoint';


export const signUpEndpoint = endpoint('post', '/users/sign-up');
export const signInEndpoint = endpoint('post', '/users/sign-in');
export const firebaseSignInEndpoint = endpoint('post', '/users/firebase-sign-in');
export const verifyCodeEndpoint = endpoint('post', '/users/verify-email');
export const resendCodeEndpoint = endpoint('post', '/users/resend-email-code');
export const forgotPasswordEndpoint = endpoint('post', '/users/forgot-password');
export const verifyResetCodeEndpoint = endpoint('post', '/users/verify-forgot-password-code');
export const resetPasswordEndpoint = endpoint('post', '/users/reset-password');
export const updateProfileEndpoint = endpoint('post', '/users/update-profile');
