import { useState } from "react";
import useAuth from "../../hooks/useAuth.js";
import ResourceEditor from "../../components/admin/ResourceEditor.jsx";
import ActiveField from "../../components/admin/ActiveField.jsx";
import StatusBadge from "../../components/admin/StatusBadge.jsx";
import { hasAdminScope } from "../../utils/admin.js";
import { getBrands, getCategories, getAttributes, getAttributeOptions, getAttributeValues, getProducts, getReviews, saveAdminResource, deleteAdminResource } from "../../services/adminService.js";

const activeColumn = { key:"is_active", label:"Trạng thái", render:row=><StatusBadge active={row.is_active}/> };
const nameColumn = { key:"name", label:"Tên" };
const activePayload = fields => fields.is_active === "true";
const idOrNull = value => value ? Number(value) : null;
const brandLoader = async options => ({rows:await getBrands(options)});
const categoryLoader = async options => ({rows:await getCategories(options)});
const attributeLoader = async options => ({rows:await getAttributes(options)});
async function optionLoader(options) {
  const [rows,attributes] = await Promise.all([getAttributeOptions(options),getAttributes(options)]);
  return { rows, attributes };
}
async function valueLoader(options) {
  const [rows,attributes,choices,products] = await Promise.all([getAttributeValues(options),getAttributes(options),getAttributeOptions(options),getProducts(options)]);
  return {rows,attributes,choices,products};
}
const reviewLoader = async options => ({rows:await getReviews(options)});
const saveTo = (resource, payload) => (fields,id,options)=>saveAdminResource(resource,payload(fields),id,options);
const removeFrom = resource => (id,options)=>deleteAdminResource(resource,id,options);
const namePayload = fields => ({name:fields.name.trim(),is_active:activePayload(fields)});
function NameFields({ item }) { return <><label>Tên<input name="name" maxLength={100} required defaultValue={item?.name || ""}/></label><ActiveField item={item}/></>; }
function CategoryFields({ item,data }) {
  return <><NameFields item={item}/><label>Slug (để trống khi tạo để tự sinh)<input name="slug" maxLength={120} pattern="[A-Za-z0-9_-]+" defaultValue={item?.slug || ""}/></label><label>Danh mục cha<select name="parent" defaultValue={item?.parent || ""}><option value="">Không có</option>{data.rows.filter(row=>row.id !== item?.id).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label></>;
}
function AttributeFields({item}) {
  return <><NameFields item={item}/><label>Kiểu thuộc tính<select name="kind" defaultValue={item?.kind || "text"}><option value="text">Nhập tự do</option><option value="option">Chọn tùy chọn</option></select></label></>;
}
function OptionFields({item,data}) {
  return <><label>Thuộc tính<select name="attribute" required defaultValue={item?.attribute || ""}><option value="">Chọn thuộc tính</option>{data.attributes.filter(a=>a.kind === "option" && (a.is_active || a.id===item?.attribute)).map(a=><option key={a.id} value={a.id} disabled={Boolean(item && item.attribute !== a.id)}>{a.name}</option>)}</select></label><label>Giá trị<input name="value" required maxLength={200} defaultValue={item?.value || ""}/></label><ActiveField item={item}/></>;
}
function ValueFields({item,data}) {
  const [attribute,setAttribute] = useState(String(item?.attribute || ""));
  const attr = data.attributes.find(a=>String(a.id)===attribute);
  const choices = data.choices.filter(o=>o.attribute===attr?.id && o.is_active);
  return <><label>SKU<select name="product" required defaultValue={item?.product || ""}><option value="">Chọn SKU</option>{data.products.map(p=><option key={p.id} value={p.id}>{p.sku} – {p.name}</option>)}</select></label><label>Thuộc tính<select name="attribute" required value={attribute} onChange={e=>setAttribute(e.target.value)}><option value="">Chọn thuộc tính</option>{data.attributes.filter(a=>a.is_active || a.id===item?.attribute).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>{attr?.kind === "option" ? <label key={attribute}>Tùy chọn<select name="option" required defaultValue={item?.attribute === attr.id ? item?.option || "" : ""}><option value="">Chọn giá trị</option>{choices.map(o=><option key={o.id} value={o.id}>{o.value}</option>)}</select></label> : attr && <label key={attribute}>Giá trị tự do<input name="text_value" maxLength={200} required defaultValue={item?.attribute === attr.id ? item?.text_value || "" : ""}/></label>}</>;
}
function ReviewFields({item}) { return <><p>SKU: {item.product_sku} · {item.rating}/5 sao · {item.username}</p><p className="admin-review-comment">{item.comment}</p><label>Trạng thái<select name="status" defaultValue={item.status}><option value="Pending">Chờ duyệt</option><option value="Approved">Duyệt</option><option value="Rejected">Từ chối</option></select></label></>; }
function useCatalogWrite(){return hasAdminScope(useAuth().user,"catalog.write");}
export function BrandManagement(){return <ResourceEditor title="Thương hiệu" loader={brandLoader} writable={useCatalogWrite()} columns={[nameColumn,activeColumn]} Fields={NameFields} save={saveTo("brands",namePayload)} remove={removeFrom("brands")} deleteMessage="Xóa thương hiệu? Nếu đang có mẫu laptop tham chiếu, hãy sửa trạng thái sang ngừng hoạt động."/>;}
export function CategoryManagement(){return <ResourceEditor title="Danh mục" loader={categoryLoader} writable={useCatalogWrite()} columns={[nameColumn,{key:"slug",label:"Slug"},{key:"parent_name",label:"Danh mục cha"},activeColumn]} Fields={CategoryFields} save={saveTo("categories",f=>({...namePayload(f),parent:idOrNull(f.parent),...(f.slug.trim()?{slug:f.slug.trim()}:{} )}))} remove={removeFrom("categories")} deleteMessage="Xóa danh mục? Không thể xóa khi đang có danh mục con hoặc mẫu laptop tham chiếu."/>;}
export function AttributeManagement(){return <ResourceEditor title="Thuộc tính" loader={attributeLoader} writable={useCatalogWrite()} columns={[nameColumn,{key:"kind",label:"Kiểu",render:r=>r.kind==="option"?"Tùy chọn":"Tự do"},activeColumn]} Fields={AttributeFields} save={saveTo("attributes",f=>({...namePayload(f),kind:f.kind}))} remove={removeFrom("attributes")}/>;}
export function AttributeOptionManagement(){return <ResourceEditor title="Tùy chọn thuộc tính" loader={optionLoader} writable={useCatalogWrite()} columns={[{key:"attribute_name",label:"Thuộc tính"},{key:"value",label:"Giá trị"},activeColumn]} Fields={OptionFields} save={saveTo("attribute-options",f=>({attribute:Number(f.attribute),value:f.value.trim(),is_active:activePayload(f)}))} remove={removeFrom("attribute-options")} canAdd={d=>d.attributes.some(a=>a.kind==="option"&&a.is_active)}/>;}
export function AttributeValueManagement(){return <ResourceEditor title="Cấu hình theo SKU" loader={valueLoader} writable={useCatalogWrite()} columns={[{key:"product_sku",label:"SKU"},{key:"attribute_name",label:"Thuộc tính"},{key:"value",label:"Giá trị",render:r=>r.option_value ?? r.text_value}]} Fields={ValueFields} save={saveTo("attribute-values",f=>({product:Number(f.product),attribute:Number(f.attribute),option:idOrNull(f.option),text_value:f.text_value?.trim()||""}))} remove={removeFrom("attribute-values")} canAdd={d=>d.products.length>0&&d.attributes.some(a=>a.is_active)}/>;}
export function ReviewManagement(){return <ResourceEditor title="Đánh giá" loader={reviewLoader} writable={hasAdminScope(useAuth().user,"reviews.manage")} create={false} columns={[{key:"product_sku",label:"SKU"},{key:"username",label:"Người gửi"},{key:"rating",label:"Sao"},{key:"comment",label:"Nội dung"},{key:"status",label:"Trạng thái"}]} Fields={ReviewFields} save={saveTo("reviews",f=>({status:f.status}))} remove={removeFrom("reviews")} deleteMessage="Xóa vĩnh viễn đánh giá? Khách hàng có thể gửi lại đánh giá cho SKU này."/>;}
