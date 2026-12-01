import { apiClient } from '@/lib/api/api-client';

const unwrapDatos = (response) => response?.datos ?? response;

export const qrApi = {
  resolverCodigo: async (codigo, options) =>
    unwrapDatos(await apiClient.get(`/qr/${encodeURIComponent(codigo)}`, options)),
};
