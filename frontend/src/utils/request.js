import { api } from "./api";

export const get = async (url, params = {}) => {
  const { data } = await api.get(url, { params });
  return data;
};

export const post = async (url, body = {}) => {
  const { data } = await api.post(url, body);
  return data;
};

export const put = async (url, body = {}) => {
  const { data } = await api.put(url, body);
  return data;
};

export const patch = async (url, body = {}) => {
  const { data } = await api.patch(url, body);
  return data;
};

export const del = async (url) => {
  const { data } = await api.delete(url);
  return data;
};

export const getList = async (url, params = {}) => {
  const res = await get(url, params);
  return { data: res.data || [], pagination: res.pagination || null };
};
