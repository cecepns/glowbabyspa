import ReactDatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Calendar } from "lucide-react";

export default function DatePicker({ label, selected, onChange, placeholder = "Pilih tanggal", showTime = false, minDate, maxDate, className = "" }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      <div className="relative">
        <ReactDatePicker
          selected={selected ? new Date(selected) : null}
          onChange={(date) => onChange(date ? (showTime ? date.toISOString() : date.toISOString().slice(0, 10)) : null)}
          dateFormat={showTime ? "dd/MM/yyyy HH:mm" : "dd/MM/yyyy"}
          showTimeSelect={showTime}
          timeFormat="HH:mm"
          timeIntervals={15}
          placeholderText={placeholder}
          minDate={minDate}
          maxDate={maxDate}
          className="input pr-10"
          wrapperClassName="w-full"
        />
        <Calendar className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      </div>
    </div>
  );
}

export function TimePicker({ label, selected, onChange, className = "" }) {
  const timeValue = selected ? new Date(`2000-01-01T${selected}`) : null;
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      <ReactDatePicker
        selected={timeValue}
        onChange={(date) => onChange(date ? date.toTimeString().slice(0, 5) : "")}
        showTimeSelect
        showTimeSelectOnly
        timeIntervals={15}
        timeCaption="Waktu"
        dateFormat="HH:mm"
        placeholderText="Pilih waktu"
        className="input"
        wrapperClassName="w-full"
      />
    </div>
  );
}
