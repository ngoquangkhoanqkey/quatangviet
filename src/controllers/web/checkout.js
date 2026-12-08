import { createHash, randomUUID } from 'node:crypto';
import { cartQuote, maxCartLines, maxCartQuantity } from '../../services/cart.js';
import { cartQuantity, validateCheckout } from '../../validators/checkout.js';
import { HttpError, notFound, rowId } from '../../utils/http.js';

const orderCode = /^GV-[0-9A-F]{16}$/;
const checkoutKey = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const sessionHash = req => createHash('sha256').update(req.sessionID).digest('hex');

function saveSession(req) {
  return new Promise((resolve,reject) => req.session.save(error => error ? reject(error) : resolve()));
}

export function checkoutController(store, orders, shippingFee) {
  const quoteFor = req => cartQuote(store,req.session.cart,shippingFee);

  async function cart(req,res) {
    const quote = await quoteFor(req);
    const notices = {
      added:'Đã thêm sản phẩm vào giỏ hàng.', updated:'Đã cập nhật giỏ hàng.',
      removed:'Đã xóa sản phẩm khỏi giỏ hàng.',
      unavailable:'Sản phẩm này hiện chưa thể đặt hàng.',
      limit:'Mỗi giỏ hàng chứa tối đa 30 sản phẩm khác nhau và 99 đơn vị mỗi sản phẩm.',
      review:'Vui lòng kiểm tra lại sản phẩm trong giỏ hàng trước khi đặt hàng.'
    };
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    res.render('pages/cart',{ title:'Giỏ hàng',quote,noindex:true,
      notice:Object.hasOwn(notices,state) ? notices[state] : '',
      warning:['unavailable','limit','review'].includes(state) });
  }

  async function changeCart(req,res,action) {
    const id = rowId(req.body.product_id);
    const basket = { ...req.session.cart };
    if (action === 'removed') {
      delete basket[id];
    } else {
      const quantity = cartQuantity(req.body.quantity);
      if (!quantity) throw new HttpError(422,'Số lượng phải từ 1 đến 99.');
      if (action === 'updated' && !Object.hasOwn(basket,id)) return res.redirect(303,'/gio-hang');
      if (!(await store.purchasableProducts([id])).length) return res.redirect(303,'/gio-hang?state=unavailable');
      const nextQuantity = quantity + (action === 'added' ? basket[id] || 0 : 0);
      if (nextQuantity > maxCartQuantity || (!Object.hasOwn(basket,id) && Object.keys(basket).length >= maxCartLines)) {
        return res.redirect(303,'/gio-hang?state=limit');
      }
      basket[id] = nextQuantity;
    }
    req.session.cart = basket;
    delete req.session.checkout;
    await saveSession(req);
    res.redirect(303,'/gio-hang?state=' + action);
  }

  async function checkout(req,res,{ values = {}, errors = {}, message = '' } = {}) {
    const quote = await quoteFor(req);
    if (!quote.eligible) return res.redirect(303,'/gio-hang?state=review');
    if (req.session.checkout?.quote !== quote.signature) {
      req.session.checkout = { key:randomUUID(),quote:quote.signature };
    }
    res.render('pages/checkout',{ title:'Thanh toán',quote,noindex:true,values,errors,message,
      checkoutKey:req.session.checkout.key });
  }

  async function place(req,res) {
    const key = req.body.checkout_key;
    if (typeof key !== 'string' || !checkoutKey.test(key)) throw new HttpError(422,'Yêu cầu đặt hàng không hợp lệ.');
    const owner = sessionHash(req);
    let order = await orders.receiptByKey(owner,key);
    if (!order) {
      const { values, errors } = validateCheckout(req.body);
      const preview = req.session.checkout;
      if (preview?.key !== key) {
        return checkout(req,res.status(409),{ values,message:'Phiên thanh toán đã thay đổi. Vui lòng kiểm tra lại đơn.' });
      }
      if (Object.keys(errors).length) return checkout(req,res.status(422),{ values,errors });
      order = await orders.place({ sessionHash:owner,key,expected:preview.quote,
        cart:req.session.cart,shippingFee,customer:values });
      if (!order) {
        return checkout(req,res.status(409),{ values,message:'Giá hoặc sản phẩm đã thay đổi. Vui lòng kiểm tra lại đơn.' });
      }
    }
    if (req.session.checkout?.key === key) {
      delete req.session.cart;
      delete req.session.checkout;
      await saveSession(req);
    }
    res.redirect(303,'/dat-hang/' + order.code);
  }

  async function receipt(req,res) {
    if (!orderCode.test(req.params.code)) throw notFound();
    const order = await orders.receiptByCode(sessionHash(req),req.params.code);
    if (!order) throw notFound();
    res.render('pages/order-confirmation',{ title:'Đã đặt hàng',order,noindex:true });
  }

  return {
    cart,checkout,place,receipt,
    add:(req,res) => changeCart(req,res,'added'),
    update:(req,res) => changeCart(req,res,'updated'),
    remove:(req,res) => changeCart(req,res,'removed')
  };
}
