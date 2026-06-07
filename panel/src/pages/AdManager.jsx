import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';

export function AdManager() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('10');
  const [file, setFile] = useState(null);

  const { data: ads = [] } = useQuery({
    queryKey: ['ads'],
    queryFn: () => api.get('/ads').then((r) => r.data),
  });

  const { data: devices = [] } = useQuery({
    queryKey: ['devices'],
    queryFn: () => api.get('/devices').then((r) => r.data),
  });

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': [], 'video/*': [] },
    maxFiles: 1,
    onDrop: ([f]) => setFile(f),
  });

  const uploadMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('media', file);
      fd.append('title', title);
      fd.append('duration_s', duration);
      return api.post('/ads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      qc.invalidateQueries(['ads']);
      setFile(null);
      setTitle('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/ads/${id}`),
    onSuccess: () => qc.invalidateQueries(['ads']),
  });

  const pushMutation = useMutation({
    mutationFn: ({ adId, deviceId }) => api.post(`/ads/${adId}/push/${deviceId}`),
  });

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-white">Reklam Yönetimi</h1>

      {/* Upload */}
      <div className="bg-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">Yeni Reklam Yükle</h2>
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition ${
            isDragActive ? 'border-blue-400 bg-blue-900/20' : 'border-slate-600 hover:border-slate-400'
          }`}
        >
          <input {...getInputProps()} />
          {file ? (
            <p className="text-green-400">{file.name}</p>
          ) : (
            <p className="text-slate-400">Görsel veya video sürükleyin ya da tıklayın</p>
          )}
        </div>
        <input
          type="text"
          placeholder="Başlık"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full bg-slate-700 text-white rounded-lg px-3 py-2"
        />
        <div className="flex items-center gap-2">
          <label className="text-slate-400 text-sm w-32">Süre (saniye)</label>
          <input
            type="number"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            min="3"
            max="60"
            className="w-24 bg-slate-700 text-white rounded-lg px-3 py-2"
          />
        </div>
        <button
          onClick={() => uploadMutation.mutate()}
          disabled={!file || !title || uploadMutation.isPending}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-2 px-6 rounded-lg"
        >
          {uploadMutation.isPending ? 'Yükleniyor...' : 'Yükle'}
        </button>
      </div>

      {/* Ad list */}
      <div className="space-y-3">
        {ads.map((ad) => (
          <div key={ad.id} className="bg-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
            <div className="flex-1">
              <p className="text-white font-medium">{ad.title}</p>
              <p className="text-slate-400 text-sm">{ad.media_type} · {ad.duration_s}s</p>
            </div>
            <div className="flex gap-2">
              <select
                className="bg-slate-700 text-white rounded px-2 py-1 text-sm"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) pushMutation.mutate({ adId: ad.id, deviceId: e.target.value });
                }}
              >
                <option value="">Cihaza Gönder</option>
                {devices.map((d) => (
                  <option key={d.device_id} value={d.device_id}>{d.name || d.device_id}</option>
                ))}
              </select>
              <button
                onClick={() => deleteMutation.mutate(ad.id)}
                className="text-red-400 hover:text-red-300 text-sm px-2"
              >
                Sil
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
