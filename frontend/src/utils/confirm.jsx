import toast from "react-hot-toast";

export const confirmDelete = (onConfirm, message = "Yakin ingin menghapus data ini?") => {
  toast((t) => (
    <div className="flex flex-col gap-2">
      <p className="text-sm">{message}</p>
      <div className="flex gap-2">
        <button onClick={() => { toast.dismiss(t.id); onConfirm(); }} className="rounded bg-red-500 px-3 py-1 text-xs text-white">Hapus</button>
        <button onClick={() => toast.dismiss(t.id)} className="rounded bg-gray-200 px-3 py-1 text-xs">Batal</button>
      </div>
    </div>
  ), { duration: 10000 });
};
