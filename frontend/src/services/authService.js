import api from "./api";

const authService = {
  login: async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    if (response.data.token) {
      localStorage.setItem("token", response.data.token);
      localStorage.setItem(
        "user",
        JSON.stringify({
          username: response.data.username,
          role: response.data.role,
          account_id: response.data.account_id,
          user_id: response.data.user_id,
          full_name: response.data.full_name,
          email: response.data.email,
          phone: response.data.phone,
          address: response.data.address,
        })
      );
      window.dispatchEvent(new Event("auth-updated"));
    }
    return response.data;
  },
  register: async (userData) => {
    const response = await api.post("/auth/register", userData);
    return response.data;
  },
  logout: () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("auth-updated"));
  },
  getCurrentUser: () => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  },
};

export default authService;
