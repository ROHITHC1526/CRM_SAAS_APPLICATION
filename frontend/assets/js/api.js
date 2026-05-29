/**
 * Centralized API Fetch Wrapper.
 * Automatically injects authorization JWT tokens, handles dynamic FormData
 * boundary headers, and intercepts 401 Unauthorized responses to invalidate
 * local sessions and redirect cleanly.
 */
const API_BASE = '/api'; // Relative route works on any hostname/port when served statically

const api = {
  request: async (method, endpoint, body = null) => {
    const token = localStorage.getItem('crm_token');
    
    // Set headers dynamically
    const headers = {};
    
    // If the body is NOT a FormData object, serialize it and set content type to JSON
    let parsedBody = body;
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      parsedBody = JSON.stringify(body);
    }
    // If it IS a FormData object, we let the browser set the boundary headers automatically

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      method,
      headers,
    };
    if (body) {
      config.body = parsedBody;
    }

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, config);

      // Session timeout handler (Intercepts 401 and logs out user cleanly)
      if (res.status === 401) {
        localStorage.removeItem('crm_token');
        localStorage.removeItem('crm_user');
        
        // Prevent redirect loops if already on login/register/landing
        const currentPath = window.location.pathname;
        if (!currentPath.includes('login.html') && !currentPath.includes('register.html') && !currentPath.includes('index.html')) {
          window.location.href = '/pages/login.html?expired=true';
        }
        throw new Error('Session expired. Please log in again.');
      }

      // Check for file download headers (like CSV files)
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('text/csv')) {
        return await res.text();
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong with the API call');
      }

      return data;
    } catch (err) {
      console.error(`API [${method}] ${endpoint} failed:`, err.message);
      throw err;
    }
  },

  get:    (url)       => api.request('GET', url),
  post:   (url, body) => api.request('POST', url, body),
  put:    (url, body) => api.request('PUT', url, body),
  delete: (url)       => api.request('DELETE', url),
};
window.api = api; // Expose globally for pages controllers
