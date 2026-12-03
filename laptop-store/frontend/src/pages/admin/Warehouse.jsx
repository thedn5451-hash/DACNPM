import { useState } from "react";
import useAuth from "../../hooks/useAuth.js";
import useAdminResource, { useAdminMutation } from "../../hooks/useAdminResource.js";
import AdminToolbar from "../../components/admin/AdminToolbar.jsx";
import AdminResource from "../../components/admin/AdminResource.jsx";
import AdminDialog from "../../components/admin/AdminDialog.jsx";
import AdminForm from "../../components/admin/AdminForm.jsx";
import ConfirmDialog from "../../components/admin/ConfirmDialog.jsx";
import DataTable from "../../components/admin/DataTable.jsx";
import ResourceEditor from "../../components/admin/ResourceEditor.jsx";
import ActiveField from "../../components/admin/ActiveField.jsx";
import { hasAdminScope } from "../../utils/admin.js";
import { warehouseList, warehouseSave, warehouseDelete, warehouseAction } from "../../services/warehouseService.js";
import { receiptPayload, serialList, integer, money, policyPayload } from "../../utils/warehouse.js";
const loader = resource => async options => ({rows:await warehouseList(resource,options)});
const col = (key,label) => ({key,label});
const amount = value => value == null ? "Chưa có" : String(value).replace(/\B(?=(\d{3})+(?!\d))/g,".") + " ₫";
const priceCol = (key,label) => ({key,label,render:r=>amount(r[key])});
const dateCol = (key,label) => ({key,label,render:r=>r[key] ? new Date(r[key]).toLocaleString("vi-VN") : "—"});
const supplierLoader = loader("suppliers");
const supplierColumns = [col("name","Tên"),col("phone","Điện thoại"),col("email","Email"),col("address","Địa chỉ"),{key:"is_active",label:"Trạng thái",render:r=>r.is_active?"Hoạt động":"Ngừng"}];
function SupplierFields({item}) {
  return <>{[["name","Tên nhà cung cấp",200],["phone","Điện thoại",40],["email","Email",254],["address","Địa chỉ",500]].map(([key,label,max])=><label key={key}>{label}<input name={key} type={key==="email"?"email":"text"} maxLength={max} required={key==="name"} defaultValue={item?.[key]??""}/></label>)}<ActiveField item={item}/></>;
}
export function SupplierManagement() {
  const {user}=useAuth();
  return <ResourceEditor title="Nhà cung cấp" loader={supplierLoader} columns={supplierColumns} writable={hasAdminScope(user,"inventory.write")} Fields={SupplierFields} save={(f,id,o)=>warehouseSave("suppliers",{...f,is_active:f.is_active==="true"},id,o)} remove={(id,o)=>warehouseDelete("suppliers",id,o)}/>;
}
async function receiptLoader(options) {
  const [rows,suppliers,products]=await Promise.all([warehouseList("purchase-receipts",options),warehouseList("suppliers",options),warehouseList("stock",options,"products")]);
  return {rows,suppliers,products};
}
function ReceiptFields({item,data,onSubmit,busy,error,blocked,onClose}) {
  const [lines,setLines]=useState(()=>item?.details.map((line,i)=>({...line,key:i,serials:line.serials.join("\n")}))||[{key:0,product:"",quantity:"1",unit_cost:"0",serials:""}]);
  const update=(key,name,value)=>setLines(old=>old.map(line=>line.key===key?{...line,[name]:value}:line));
  return <AdminForm title={item?"Sửa phiếu nháp":"Lập phiếu nhập"} busy={busy} error={error} blocked={blocked} onClose={onClose} onSave={f=>onSubmit(()=>({...receiptPayload(f,lines),...(item?.updated_at?{expected_updated_at:item.updated_at}:{})}))}>
    <label>Mã phiếu<input name="receipt_code" required maxLength={60} defaultValue={item?.receipt_code??""}/></label>
    <label>Nhà cung cấp<select name="supplier" required defaultValue={item?.supplier??""}><option value="">Chọn nhà cung cấp</option>{data.suppliers.filter(s=>s.is_active||s.id===item?.supplier).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label>Ghi chú<textarea name="note" maxLength={500} defaultValue={item?.note??""}/></label>
    <p>Nhập serial/IMEI thật, mỗi dòng một mã. Có thể bổ sung sau khi nhận hàng.</p>
    {lines.map((line,i)=><fieldset className="admin-spec-fields warehouse-line" key={line.key}><legend>Dòng {i+1}</legend>
      <label>SKU<select required value={line.product} onChange={e=>update(line.key,"product",e.target.value)}><option value="">Chọn SKU</option>{data.products.map(p=><option key={p.id} value={p.id}>{p.sku} – {p.name}</option>)}</select></label>
      <label>Số lượng<input type="number" min="1" max="100000" required value={line.quantity} onChange={e=>update(line.key,"quantity",e.target.value)}/></label>
      <label>Giá nhập (₫)<input type="number" min="0" max="999999999999" required value={line.unit_cost} onChange={e=>update(line.key,"unit_cost",e.target.value)}/></label>
      <label>Serial/IMEI<textarea rows={3} value={line.serials} onChange={e=>update(line.key,"serials",e.target.value)}/></label>
      <button type="button" disabled={lines.length<=1} onClick={()=>setLines(old=>old.filter(l=>l.key!==line.key))}>Bỏ dòng</button>
    </fieldset>)}
    <button type="button" disabled={lines.length>=100} onClick={()=>setLines(old=>[...old,{key:Math.max(...old.map(l=>l.key))+1,product:"",quantity:"1",unit_cost:"0",serials:""}])}>+ Thêm dòng hàng</button>
  </AdminForm>;
}
export function ReceiptManagement() {
  const {user}=useAuth();const writable=hasAdminScope(user,"inventory.write");
  const resource=useAdminResource(receiptLoader);
  const [dialog,setDialog]=useState(null);const [query,setQuery]=useState("");const [notice,setNotice]=useState("");
  const mutation=useAdminMutation(()=>{setDialog(null);setNotice("Đã cập nhật phiếu nhập.");resource.refresh();});
  const open=(kind,item=null)=>{mutation.reset();setNotice("");setDialog({kind,item});};
  const close=()=>{if(!mutation.busy){setDialog(null);if(mutation.uncertain)resource.refresh();}};
  const rows=(resource.data?.rows||[]).filter(r=>JSON.stringify(r).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const columns=[col("receipt_code","Mã phiếu"),col("supplier_name","Nhà cung cấp"),col("status","Trạng thái"),priceCol("total_cost","Tổng nhập"),dateCol("confirmed_at","Ngày nhận"),{key:"actions",label:"Thao tác",render:r=><div className="table-actions"><button type="button" onClick={()=>open("detail",r)}>Chi tiết</button>{writable&&r.status==="Draft"&&<><button type="button" onClick={()=>open("edit",r)}>Sửa</button><button type="button" onClick={()=>open("confirm",r)}>Xác nhận</button><button type="button" onClick={()=>open("cancel",r)}>Hủy phiếu</button></>}</div>}];
  return <section><AdminToolbar title="Phiếu nhập hàng" count={`${rows.length} phiếu`} onRefresh={resource.refresh} onAdd={writable?()=>open("add"):undefined} addLabel="+ Lập phiếu" disabled={resource.loading||mutation.busy||!!dialog} addDisabled={!resource.data?.products.length||!resource.data?.suppliers.some(s=>s.is_active)}/>
    <label className="admin-search-label">Tra cứu phiếu<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>{notice&&<p role="status" className="admin-success">{notice}</p>}
    <AdminResource resource={resource}>{resource.data&&<DataTable rows={rows} columns={columns} label="Phiếu nhập"/>}</AdminResource>
    {dialog&&resource.data&&(["add","edit"].includes(dialog.kind)?<ReceiptFields item={dialog.item} data={resource.data} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onSubmit={make=>mutation.run(o=>warehouseSave("purchase-receipts",make(),dialog.item?.id,o))}/>:dialog.kind==="detail"?<AdminDialog title={dialog.item.receipt_code} onClose={close}><p>{dialog.item.status} · {dialog.item.supplier_name}</p><p>{dialog.item.note}</p>{dialog.item.details.map(d=><p key={d.id}>{d.product_sku}: {d.quantity} × {amount(d.unit_cost)}; serial: {d.serials.join(", ")||"chưa nhập"}</p>)}</AdminDialog>:<ConfirmDialog title={dialog.kind==="confirm"?"Xác nhận nhận hàng":"Hủy phiếu nháp"} message={`${dialog.item.receipt_code}: ${dialog.kind==="confirm"?"tạo lô, cộng tồn và đánh giá giá bán?":"hủy phiếu, không cộng tồn?"}`} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onConfirm={()=>mutation.run(o=>warehouseAction("purchase-receipts",dialog.item.id,dialog.kind,{expected_updated_at:dialog.item.updated_at},o))}/>)}
  </section>;
}
const stockLoader=loader("stock"), batchLoader=loader("batches"), serialLoader=loader("serials"), movementLoader=loader("inventory-transactions"), pricingLoader=loader("pricing"), historyLoader=loader("price-history"), alertLoader=loader("price-alerts");
function ActionTable({title,loader:load,columns,scope,actions=[]}) {
  const {user}=useAuth();const writable=hasAdminScope(user,scope);const resource=useAdminResource(load);
  const [query,setQuery]=useState("");const [dialog,setDialog]=useState(null);const [notice,setNotice]=useState("");
  const mutation=useAdminMutation(()=>{setDialog(null);setNotice("Đã thực hiện thao tác.");resource.refresh();});
  const rows=(resource.data?.rows||[]).filter(r=>JSON.stringify(r).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const open=(row,action)=>{setNotice("");mutation.reset();setDialog({row,action});};
  const close=()=>{if(!mutation.busy){setDialog(null);if(mutation.uncertain)resource.refresh();}};
  const cols=actions.length?[...columns,{key:"actions",label:"Thao tác",render:row=>writable?<div className="table-actions">{actions.filter(a=>!a.allowed||a.allowed(row)).map(a=><button key={a.label} type="button" onClick={()=>open(row,a)}>{a.label}</button>)}</div>:"Chỉ xem"}]:columns;
  const Fields=dialog?.action.Fields;
  return <section><AdminToolbar title={title} count={`${rows.length} bản ghi`} onRefresh={resource.refresh} disabled={resource.loading||mutation.busy||!!dialog}/><label className="admin-search-label">Tra cứu<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>{notice&&<p role="status" className="admin-success">{notice}</p>}<AdminResource resource={resource}>{resource.data&&<DataTable rows={rows} columns={cols} label={title}/>}</AdminResource>
    {dialog&&<AdminForm title={dialog.action.label} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onSave={f=>mutation.run(o=>dialog.action.run(dialog.row,f,o))}>{Fields?<Fields row={dialog.row}/>:<p>Xác nhận thực hiện thao tác cho {dialog.row.sku||dialog.row.id}?</p>}</AdminForm>}
  </section>;
}
const stockColumns=[col("sku","SKU"),col("name","Tên"),col("quantity_on_hand","Tồn thực tế"),col("reserved_quantity","Đã giữ"),col("available_quantity","Có thể bán"),col("untracked_quantity","Chưa phân lô"),col("reorder_level","Mức đặt lại"),{key:"low",label:"Cảnh báo",render:r=>r.available_quantity<=r.reorder_level?"Tồn thấp":"—"}];
const reorder=[{label:"Mức đặt lại",Fields:({row})=><label>Mức đặt lại<input type="number" name="reorder_level" min="0" required defaultValue={row.reorder_level}/></label>,run:(r,f,o)=>warehouseAction("stock",r.id,"reorder",{reorder_level:integer(f.reorder_level,0,2147483647,"Mức đặt lại")},o)}];
export function StockManagement(){return <><p className="admin-feedback">Tồn thực tế gồm cả hàng đã giữ cho đơn. Chưa phân lô là tồn đầu kỳ hoặc điều chỉnh cũ, không phải serial giả.</p><ActionTable title="Tồn kho" loader={stockLoader} columns={stockColumns} scope="inventory.write" actions={reorder}/></>;}
const batchActions=[{label:"Sửa ghi chú",Fields:({row})=><label>Ghi chú<textarea name="note" maxLength={500} defaultValue={row.note}/></label>,run:(r,f,o)=>warehouseSave("batches",{note:f.note},r.id,o)},{label:"Bổ sung serial",allowed:r=>r.serial_count<r.quantity&&r.remaining_quantity===r.quantity,Fields:()=> <label>Serial/IMEI (mỗi dòng một mã)<textarea name="serials" required rows={5}/></label>,run:(r,f,o)=>warehouseAction("batches",r.id,"serials",{serials:serialList(f.serials)},o)}];
export function BatchManagement(){return <ActionTable title="Lô nhập hàng" loader={batchLoader} columns={[col("batch_code","Mã lô"),col("sku","SKU"),priceCol("unit_cost","Giá nhập"),col("quantity","SL nhập"),col("remaining_quantity","SL thực tế"),col("serial_count","Số serial"),col("status","Trạng thái"),dateCol("received_at","Ngày nhận"),col("note","Ghi chú")]} scope="inventory.write" actions={batchActions}/>;}
export function SerialManagement(){return <ActionTable title="Serial / IMEI" loader={serialLoader} columns={[col("serial_number","Serial/IMEI"),col("sku","SKU"),col("batch_code","Mã lô"),col("status","Trạng thái")]} scope="inventory.write"/>;}
export function InventoryHistory(){return <ActionTable title="Biến động tồn kho" loader={movementLoader} columns={[col("sku","SKU"),col("kind","Loại"),col("on_hand_delta","Δ tồn"),col("reserved_delta","Δ giữ"),col("on_hand_after","Tồn sau"),col("reserved_after","Giữ sau"),col("order","Đơn"),col("receipt","Phiếu"),col("actor","Người thực hiện"),col("reason","Lý do"),dateCol("created_at","Thời điểm")]} scope="inventory.write"/>;}
async function policyLoader(options){const [rows,categories]=await Promise.all([warehouseList("price-policies",options),warehouseList("price-policies",options,"categories")]);return {rows,categories};}
function PolicyFields({item,data}){return <><label>Tên chính sách<input name="name" required maxLength={120} defaultValue={item?.name??""}/></label><label>Danh mục<select name="category" defaultValue={item?.category??""}><option value="">Chính sách chung</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Biên lợi nhuận tối thiểu (%)<input name="min_margin" type="number" min="0" max="99.99" step="0.01" required defaultValue={item?.min_margin??"10"}/></label><label>Giảm tối đa (%)<input name="max_discount" type="number" min="0" max="100" step="0.01" required defaultValue={item?.max_discount??"10"}/></label><label>Số ngày chậm luân chuyển<input name="slow_moving_days" type="number" min="1" max="36500" required defaultValue={item?.slow_moving_days??90}/></label><label>Định giá tự động<select name="auto_enabled" defaultValue={String(item?.auto_enabled??true)}><option value="true">Bật</option><option value="false">Tắt</option></select></label></>;}
export function PolicyManagement(){const {user}=useAuth();return <ResourceEditor title="Chính sách giá" loader={policyLoader} columns={[col("name","Tên"),col("category","Danh mục ID"),col("min_margin","Biên tối thiểu %"),col("max_discount","Giảm tối đa %"),col("slow_moving_days","Số ngày"),{key:"auto_enabled",label:"Tự động",render:r=>r.auto_enabled?"Bật":"Tắt"}]} writable={hasAdminScope(user,"pricing.write")} Fields={PolicyFields} save={(f,id,o)=>warehouseSave("price-policies",policyPayload(f),id,o)} remove={(id,o)=>warehouseDelete("price-policies",id,o)}/>;}
const pricingActions=[{label:"Điều chỉnh giá",Fields:({row})=><><label>Giá mới (₫)<input type="number" min="0" max="999999999999" required name="price" defaultValue={row.price}/></label><label>Lý do<textarea required name="reason" maxLength={500}/></label></>,run:(r,f,o)=>warehouseAction("pricing",r.id,"adjust",{price:money(f.price),reason:f.reason,expected_updated_at:r.updated_at},o)},{label:"Đánh giá giá",run:(r,f,o)=>warehouseAction("pricing",r.id,"evaluate",{},o)}];
export function PricingManagement(){return <><p className="admin-feedback">Giá nhập tham chiếu là giá cao nhất của các lô còn trong kho. SKU chưa có lô không có giá gợi ý.</p><ActionTable title="Tổng quan giá bán" loader={pricingLoader} columns={[col("sku","SKU"),col("name","Tên"),priceCol("price","Giá bán"),col("pricing_mode","Chế độ"),priceCol("unit_cost","Giá nhập tham chiếu"),col("policy_name","Chính sách"),priceCol("suggested_price","Giá gợi ý")]} scope="pricing.write" actions={pricingActions}/></>;}
export function PriceHistory(){return <ActionTable title="Lịch sử giá" loader={historyLoader} columns={[col("sku","SKU"),priceCol("old_price","Giá cũ"),priceCol("new_price","Giá mới"),col("changed_by","Người đổi"),col("reason","Lý do"),dateCol("created_at","Thời điểm")]} scope="pricing.write"/>;}
const alertActions=[{label:"Xử lý cảnh báo",allowed:r=>r.status==="Open",Fields:()=>{const [resolution,setResolution]=useState("KeepPrice");return <><label>Phương án<select name="resolution" value={resolution} onChange={e=>setResolution(e.target.value)}><option value="KeepPrice">Giữ giá</option><option value="Clearance">Xả hàng</option><option value="RestoreAuto">Khôi phục Auto</option></select></label>{resolution==="Clearance"&&<label>Giá xả (₫)<input type="number" name="price" required min="0" max="999999999999"/></label>}</>;},run:(r,f,o)=>warehouseAction("price-alerts",r.id,"resolve",{resolution:f.resolution,price:f.resolution==="Clearance"?money(f.price):null},o)}];
export function PriceAlerts(){return <ActionTable title="Cảnh báo định giá" loader={alertLoader} columns={[col("sku","SKU"),col("batch","Lô ID"),col("kind","Loại"),col("message","Cảnh báo"),col("status","Trạng thái"),col("resolution","Phương án"),col("resolved_by","Người xử lý"),dateCol("resolved_at","Ngày xử lý")]} scope="pricing.write" actions={alertActions}/>;}
