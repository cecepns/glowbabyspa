import { useState, useEffect, useCallback } from "react";
import { useDebounce } from "./useDebounce";
import { getList } from "@/utils/request";

export const useDataList = (endpoint, extraParams = {}) => {
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const debouncedSearch = useDebounce(search);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getList(endpoint, { page, limit, search: debouncedSearch, ...extraParams });
      setData(res.data);
      setPagination(res.pagination);
    } catch {
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [endpoint, page, limit, debouncedSearch, JSON.stringify(extraParams)]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { setPage(1); }, [debouncedSearch]);

  return { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch: fetchData };
};
