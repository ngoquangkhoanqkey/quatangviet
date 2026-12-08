import { orderStatuses, orderTransitions } from '../../models/orders.js';
import { formToken } from '../../middlewares/security.js';
import { HttpError, notFound, pageNumber, rowId } from '../../utils/http.js';
import { stringValue } from '../../utils/text.js';

const pageSize = 20;

export function orderAdminController(model) {
  function view(req,res,template,data) {
    const flash = req.session.flash || null;
    if (flash) delete req.session.flash;
    res.render('admin/' + template,{ ...data,statuses:orderStatuses,csrf:formToken(req),flash });
  }

  async function listing(req,res) {
    const search = stringValue(req.query.q).slice(0,120);
    const filter = stringValue(req.query.status);
    const status = Object.hasOwn(orderStatuses,filter) ? filter : '';
    const page = pageNumber(req.query.page);
    const { items, total } = await model.list({ search,status,limit:pageSize,offset:(page-1)*pageSize });
    const pageLink = index => '/admin/orders?' + new URLSearchParams({ q:search,status,page:index });
    view(req,res,'orders',{ title:'Đơn hàng',items,search,status,page,pages:Math.ceil(total/pageSize),pageLink });
  }

  async function detail(req,res) {
    const data = await model.detail(rowId(req.params.id));
    if (!data) throw notFound();
    view(req,res,'order',{ title:'Đơn ' + data.order.code,...data,actions:orderTransitions[data.order.status] });
  }

  async function update(req,res) {
    const id = rowId(req.params.id);
    const from = stringValue(req.body.from);
    const to = stringValue(req.body.status);
    if (!Object.hasOwn(orderTransitions,from) || !orderTransitions[from].includes(to)) {
      throw new HttpError(422,'Chuyển trạng thái đơn hàng không hợp lệ.');
    }
    if (!await model.updateStatus(id,from,to)) {
      req.session.flash = {type:'warning',text:'Đơn hàng đã được cập nhật. Hãy kiểm tra lại trạng thái.'};
    } else {
      req.session.flash = {type:'success',text:'Đã cập nhật đơn hàng.'};
    }
    res.redirect(303,'/admin/orders/' + id);
  }

  return { listing,detail,update };
}
