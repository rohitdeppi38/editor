/** Download a local JavaScript snapshot without changing the shared document. */
export function downloadCode(code) {
  const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'shared-code.js';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Let the browser begin the download before releasing the URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
