class DirectUploadUnavailable extends Error {}

export async function transferUpload(
  file: File,
  signedUrl: string,
  intentId: string,
  onProgress: (percent: number) => void,
  onFallback: () => void,
) {
  try {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", signedUrl);
      xhr.setRequestHeader("Content-Type", file.type);
      xhr.timeout = 120000;
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable)
          onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onerror = () => reject(new DirectUploadUnavailable());
      xhr.ontimeout = () => reject(new DirectUploadUnavailable());
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(
              Error("El almacenamiento rechazó la carga. Inténtalo de nuevo."),
            );
      xhr.send(file);
    });
  } catch (error) {
    if (!(error instanceof DirectUploadUnavailable)) throw error;
    onFallback();
    const response = await fetch(`/api/uploads/${intentId}/transfer`, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw Error(
        data.error || "No pudimos subir el archivo. Inténtalo de nuevo.",
      );
    }
  }
}
