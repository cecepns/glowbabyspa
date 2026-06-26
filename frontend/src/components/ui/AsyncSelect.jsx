import Select from "react-select";
import AsyncSelectBase from "react-select/async";
import { getList } from "@/utils/request";

const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: 42,
    borderRadius: "0.5rem",
    borderColor: state.isFocused ? "#ec4899" : "#d1d5db",
    boxShadow: state.isFocused ? "0 0 0 1px #ec4899" : "none",
    "&:hover": { borderColor: state.isFocused ? "#ec4899" : "#9ca3af" },
  }),
  menu: (base) => ({ ...base, zIndex: 50 }),
};

export default function AsyncSelect({
  label,
  value,
  onChange,
  endpoint,
  params = {},
  getOptionLabel = (o) => o.label,
  getOptionValue = (o) => o.value,
  mapOption,
  placeholder = "Pilih...",
  isClearable = true,
  isDisabled = false,
  className = "",
}) {
  const loadOptions = async (inputValue) => {
    try {
      const res = await getList(endpoint, { ...params, search: inputValue, limit: 20, page: 1 });
      return (res.data || []).map((item) =>
        mapOption ? mapOption(item) : { value: item.id, label: item.name, ...item }
      );
    } catch {
      return [];
    }
  };

  return (
    <div className={`react-select-container ${className}`}>
      {label && <label className="label">{label}</label>}
      <AsyncSelectBase
        cacheOptions
        defaultOptions
        loadOptions={loadOptions}
        value={value}
        onChange={onChange}
        getOptionLabel={getOptionLabel}
        getOptionValue={getOptionValue}
        placeholder={placeholder}
        isClearable={isClearable}
        isDisabled={isDisabled}
        styles={selectStyles}
        noOptionsMessage={() => "Tidak ada data"}
        loadingMessage={() => "Memuat..."}
      />
    </div>
  );
}

export function SimpleSelect({ label, value, onChange, options, placeholder = "Pilih...", isClearable = false, isDisabled = false, className = "" }) {
  return (
    <div className={`react-select-container ${className}`}>
      {label && <label className="label">{label}</label>}
      <Select
        value={options.find((o) => o.value === value) || null}
        onChange={(opt) => onChange(opt?.value ?? null)}
        options={options}
        placeholder={placeholder}
        isClearable={isClearable}
        isDisabled={isDisabled}
        styles={selectStyles}
        noOptionsMessage={() => "Tidak ada data"}
      />
    </div>
  );
}
