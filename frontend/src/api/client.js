const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  
  const headers = options.headers || {};
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  
  // Format body
  if (options.body && !(options.body instanceof URLSearchParams)) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  
  const config = {
    ...options,
    headers,
  };
  
  const response = await fetch(url, config);
  
  if (response.status === 204) {
    return null;
  }
  
  const data = await response.json();
  
  if (!response.ok) {
    // If token has expired or is invalid, dispatch logout event
    if (response.status === 401 && path !== "/auth/login") {
      localStorage.removeItem("token");
      sessionStorage.removeItem("token");
      window.dispatchEvent(new Event("auth_expired"));
    }
    
    // Extract FastAPI HTTPException details
    const errorMsg = typeof data.detail === "string" 
      ? data.detail 
      : (Array.isArray(data.detail) ? data.detail[0]?.msg : null) || "An unexpected error occurred";
      
    throw new Error(errorMsg);
  }
  
  return data;
}

export const api = {
  get: (path) => request(path, { method: "GET" }),
  
  post: (path, body, isFormUrlEncoded = false) => {
    let reqBody = body;
    const headers = {};
    
    if (isFormUrlEncoded && body) {
      const params = new URLSearchParams();
      Object.entries(body).forEach(([key, val]) => params.append(key, val));
      reqBody = params;
      headers["Content-Type"] = "application/x-www-form-urlencoded";
    }
    
    return request(path, { method: "POST", body: reqBody, headers });
  },
  
  delete: (path) => request(path, { method: "DELETE" }),
};
