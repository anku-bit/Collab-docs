import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  withCredentials: true,
});

API.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

API.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register:      data => API.post('/auth/register', data),
  login:         data => API.post('/auth/login', data),
  me:            ()   => API.get('/auth/me'),
  updateProfile: data => API.put('/auth/profile', data),
};

export const docAPI = {
  list:               params          => API.get('/documents', { params }),
  create:             data            => API.post('/documents', data),
  get:                (id, params)    => API.get(`/documents/${id}`, { params }),
  update:             (id, data)      => API.put(`/documents/${id}`, data),
  delete:             id              => API.delete(`/documents/${id}`),
  addCollaborator:    (id, data)      => API.post(`/documents/${id}/collaborators`, data),
  removeCollaborator: (id, userId)    => API.delete(`/documents/${id}/collaborators/${userId}`),
  generateShare:      id              => API.post(`/documents/${id}/share`),
  revokeShare:        id              => API.delete(`/documents/${id}/share`),
  getVersions:        id              => API.get(`/documents/${id}/versions`),
  restoreVersion:     (id, rev)       => API.post(`/documents/${id}/versions/${rev}/restore`),
  addComment:         (id, data)      => API.post(`/documents/${id}/comments`, data),
  resolveComment:     (id, cid)       => API.put(`/documents/${id}/comments/${cid}/resolve`),
  star:               id              => API.post(`/documents/${id}/star`),
};

export const userAPI = {
  search: q => API.get('/users/search', { params: { q } }),
};

export default API;
