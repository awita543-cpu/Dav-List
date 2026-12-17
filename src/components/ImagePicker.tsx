"use client";

import { useEffect, useState } from "react";

type ImagePickerProps = {
  label: string;
  file: File | null;
  currentUrl?: string | null;
  onChange: (file: File | null) => void;
  wide?: boolean;
};

export function ImagePicker({ label, file, currentUrl, onChange, wide = false }: ImagePickerProps) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shown = preview ?? currentUrl ?? null;
  const previewClass = wide ? "preview wide" : "preview";

  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className="image-picker">
        {shown ? <img className={previewClass} src={shown} alt="" /> : <span className={`${previewClass} blank`}>Sin imagen</span>}
        <label className="upload-label">
          {shown ? "Cambiar imagen" : "Elegir imagen"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              onChange(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </label>
        {file && (
          <button type="button" className="secondary" onClick={() => onChange(null)}>
            Quitar selección
          </button>
        )}
      </div>
    </div>
  );
}
