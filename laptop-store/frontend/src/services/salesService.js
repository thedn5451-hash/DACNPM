import api from "./api.js";
import { adminId } from "../utils/admin.js";
const base="/api/accounts/admin/";
const resources=new Set(["promotions","coupons"]);
function resourcePath(name,id){if(!resources.has(name))throw new Error("Tài nguyên không hợp lệ.");return `${base}${name}/${id===undefined?"":`${adminId(id)}/`}`;}
export const listSalesResource=async(name,options)=>(await api.get(resourcePath(name),options)).data;
export const saveSalesResource=async(name,data,id,options)=>(await (id===undefined?api.post(resourcePath(name),data,options):api.patch(resourcePath(name,id),data,options))).data;
export const deleteSalesResource=async(name,id,options)=>api.delete(resourcePath(name,id),options);
export const staffOrders=async(filters,options)=>(await api.get(base+"orders/",{...options,params:filters})).data;
const orderPath=id=>`${base}orders/${adminId(id)}/`;
export const staffOrder=async(id,options)=>(await api.get(orderPath(id),options)).data;
export const serialCandidates=async(id,options)=>(await api.get(orderPath(id)+"serials/",options)).data;
export async function staffAction(id,action,data,options){if(!["confirm","cancel","paid","ship","complete","reconcile"].includes(action))throw new Error("Thao tác không hợp lệ.");return (await api.post(orderPath(id)+action+"/",data,{...options,timeout:35000})).data;}
export const posProducts=async(options)=>(await api.get(base+"pos/",options)).data;
export const createPOS=async(data,options)=>(await api.post(base+"pos/",data,options)).data;
export async function invoicePDF(id,options){const response=await api.get(orderPath(id)+"invoice/",{...options,responseType:"blob"});if(!response.headers["content-type"]?.startsWith("application/pdf"))throw new Error("Máy chủ không trả PDF hợp lệ.");return response.data;}
