import { postJson } from './api';

// 202 Accepted, no body. Throws ApiError (code 'validation_failed', fieldErrors) when the server rejects it.
export const sendContactMessage = (formData) => postJson('/contact-messages', formData);
