/**
 * Shrinks a photo in the browser before upload, so a straight-from-the-phone picture fits the
 * limit and loads quickly. Re-encoding also drops embedded details such as GPS location.
 */
export async function prepareImage(file: File, maxWidth = 2560): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    // Not something the browser can read: send it as it is and let the server judge it.
    return file;
  }
}
