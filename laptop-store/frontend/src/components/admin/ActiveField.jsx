export default function ActiveField({ item }) {
  return <label>Trạng thái<select name="is_active" defaultValue={String(item?.is_active !== false)}><option value="true">Đang kinh doanh</option><option value="false">Ngừng kinh doanh</option></select></label>;
}
