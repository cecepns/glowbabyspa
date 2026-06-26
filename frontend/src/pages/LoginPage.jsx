import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Baby, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { post } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return toast.error("Email dan password wajib diisi");
    setLoading(true);
    try {
      const res = await post(API_ENDPOINTS.AUTH.LOGIN, { email, password });
      login(res.data.token, res.data.user);
      toast.success("Login berhasil!");
      navigate("/");
    } catch (err) {
      toast.error(err.response?.data?.message || "Login gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 via-pink-50 to-purple-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-500 shadow-lg">
            <Baby className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">GlowBabySpa</h1>
          <p className="mt-2 text-gray-500">Masuk ke sistem POS</p>
        </div>
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <label className="label">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="admin@glowbabyspa.com" />
          </div>
          <div>
            <label className="label">Password</label>
            <div className="relative">
              <input type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} className="input pr-10" placeholder="••••••••" />
              <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? "Memproses..." : "Masuk"}
          </button>
          <p className="text-center text-xs text-gray-400">Demo: admin@glowbabyspa.com / admin123</p>
        </form>
      </div>
    </div>
  );
}
