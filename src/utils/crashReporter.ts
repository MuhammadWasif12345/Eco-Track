export const reportError = async (error: Error, context?: string) => {
  try {
    await fetch('/api/logs/crash', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: error.message || 'Unknown error',
        stack: error.stack,
        url: window.location.href,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString(),
        source: 'frontend',
        context,
      }),
    });
  } catch (e) {
    console.error('Failed to report error to backend:', e);
  }
};
