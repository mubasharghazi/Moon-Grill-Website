import { useState } from "react";
import { useRequestUploadUrl } from "@workspace/api-client-react";

export function useFileUpload() {
  const req = useRequestUploadUrl();
  const [uploading, setUploading] = useState(false);
  async function upload(file: File): Promise<string> {
    setUploading(true);
    try {
      const { uploadURL, objectPath } = await req.mutateAsync({
        data: { name: file.name, size: file.size, contentType: file.type || "application/octet-stream" },
      });
      const res = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!res.ok) throw new Error("Upload failed");
      return objectPath;
    } finally {
      setUploading(false);
    }
  }
  return { upload, uploading };
}
