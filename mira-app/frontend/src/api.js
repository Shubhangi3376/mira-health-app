import axios from 'axios'

const api = axios.create({ baseURL: '/patients' })

export const getPatients   = ()           => api.get('/').then(r => r.data)
export const getPatient    = (id)         => api.get(`/${id}`).then(r => r.data)
export const createPatient = (data)       => api.post('/', data).then(r => r.data)
export const updatePatient = (id, data)   => api.put(`/${id}`, data).then(r => r.data)
export const deletePatient = (id)         => api.delete(`/${id}`)
