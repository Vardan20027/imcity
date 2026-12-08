import endpoint from '../../../utils/endpoint';

const refreshTokenEndpoint = endpoint('post', '/users/refresh-token');

export { refreshTokenEndpoint };
