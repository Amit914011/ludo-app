
import { apiRequest } from './api';

export type AuthUser = {
  _id: string;
  playerId?: string | null;
  username: string;
  displayName?: string;
  email: string;
  avatar?: string;
  profileImageUrl?: string | null;
  countryCode?: string | null;
  onboardingCompleted?: boolean;
  termsAcceptedAt?: string | null;
};

export type AuthResponse = {
  success: boolean;
  message: string;
  data?: {
    user: AuthUser;
    accessToken: string;
    refreshToken?: string;
    expiresIn?: number;
  };
};

export type UserProfileResponse = {
  success?: boolean;
  message?: string;
  data?: {
    user?: AuthUser;
  } | AuthUser;
  user?: AuthUser;
};

export const registerUserRequest = (data: {
  username: string;
  displayName: string;
  email: string;
  password: string;
}) => {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: data,
  });
};

export const loginUserRequest = (data: {
  email: string;
  password: string;
}) => {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: data,
  });
};

export const getUserProfileRequest = (token: string) => {
  return apiRequest<UserProfileResponse>('/auth/me', {
    method: 'GET',
    token,
  });
};

export const updateUserProfileRequest = (
  token: string,
  data: {
    username?: string;
    displayName?: string;
    avatar?: string;
    preferredLanguage?: 'en' | 'hi';
    countryCode?: string | null;
    acceptTerms?: boolean;
    completeOnboarding?: boolean;
  },
) => {
  return apiRequest<UserProfileResponse>('/auth/me', {
    method: 'PATCH',
    body: data,
    token,
  });
};

export const uploadProfilePhotoRequest = (
  token: string,
  data: { mimeType: string; dataBase64: string },
) => {
  return apiRequest<UserProfileResponse>('/auth/me/avatar-photo', {
    method: 'POST',
    body: data,
    token,
  });
};

export const removeProfilePhotoRequest = (token: string) => {
  return apiRequest<UserProfileResponse>('/auth/me/avatar-photo', {
    method: 'DELETE',
    token,
  });
};

export const changePasswordRequest = (
  token: string,
  data: { currentPassword: string; newPassword: string },
) => {
  return apiRequest<{ success: boolean; message: string }>(
    '/auth/change-password',
    {
      method: 'POST',
      body: data,
      token,
    },
  );
};

export const deleteUserAccountRequest = (
  token: string,
  data: { password: string },
) => {
  return apiRequest('/auth/me', {
    method: 'DELETE',
    body: data,
    token,
  });
};

export const logoutUserRequest = (token: string) => {
  return apiRequest<{
    success: boolean;
    message: string;
  }>('/auth/logout', {
    method: 'POST',
    token,
  });
};

export const refreshSessionRequest = (refreshToken: string) => {
  return apiRequest<AuthResponse>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
  });
};

export const leaveMatchHttpRequest = (token: string, matchId: string) => {
  return apiRequest<{ success: boolean; matchId: string }>(
    `/v1/matches/${encodeURIComponent(matchId)}/leave`,
    {
      method: 'POST',
      token,
    },
  );
};

export const forgotPasswordRequest = (email: string) => {
  return apiRequest<{
    success: boolean;
    message: string;
    code?: string;
    data?: {
      cooldownSeconds?: number;
      expiresInSeconds?: number;
    };
  }>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
};

export const verifyResetOtpRequest = (email: string, code: string) => {
  return apiRequest<{
    success: boolean;
    message: string;
    code?: string;
    data?: {
      resetToken: string;
    };
  }>('/auth/verify-reset-otp', {
    method: 'POST',
    body: { email, code },
  });
};

export const resetPasswordRequest = (params: {
  email: string;
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}) => {
  return apiRequest<{
    success: boolean;
    message: string;
    code?: string;
  }>('/auth/reset-password', {
    method: 'POST',
    body: params,
  });
};
