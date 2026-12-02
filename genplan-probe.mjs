//#region \0rolldown/runtime.js
var e = Object.create, t = Object.defineProperty, n = Object.getOwnPropertyDescriptor, r = Object.getOwnPropertyNames, i = Object.getPrototypeOf, a = Object.prototype.hasOwnProperty, o = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), s = (e, i, o, s) => {
	if (i && typeof i == "object" || typeof i == "function") for (var c = r(i), l = 0, u = c.length, d; l < u; l++) d = c[l], !a.call(e, d) && d !== o && t(e, d, {
		get: ((e) => i[e]).bind(null, d),
		enumerable: !(s = n(i, d)) || s.enumerable
	});
	return e;
}, c = (n, r, o) => (o = n == null ? {} : e(i(n)), s(r || !n || !n.__esModule || !a.call(n, "default") ? t(o, "default", {
	value: n,
	enumerable: !0
}) : o, n)), l = 4294967296, u = 12, d = typeof TextDecoder > "u" ? null : new TextDecoder("utf-8"), f = 0, p = 1, m = 2, h = 5, g = class {
	constructor(e) {
		this.buf = ArrayBuffer.isView(e) ? e : new Uint8Array(e), this.dataView = new DataView(this.buf.buffer, this.buf.byteOffset, this.buf.byteLength), this.pos = 0, this.type = 0, this._valueStart = -1, this.length = this.buf.length;
	}
	readFields(e, t, n = this.length) {
		let r;
		for (; r = this.nextField(n);) e(r, t, this);
		return t;
	}
	readMessage(e, t) {
		return this.readFields(e, t, this.readVarint() + this.pos);
	}
	readFixed32() {
		let e = this.dataView.getUint32(this.pos, !0);
		return this.pos += 4, e;
	}
	readSFixed32() {
		let e = this.dataView.getInt32(this.pos, !0);
		return this.pos += 4, e;
	}
	readFixed64() {
		let e = this.dataView.getUint32(this.pos, !0) + this.dataView.getUint32(this.pos + 4, !0) * l;
		return this.pos += 8, e;
	}
	readSFixed64() {
		let e = this.dataView.getUint32(this.pos, !0) + this.dataView.getInt32(this.pos + 4, !0) * l;
		return this.pos += 8, e;
	}
	readFloat() {
		let e = this.dataView.getFloat32(this.pos, !0);
		return this.pos += 4, e;
	}
	readDouble() {
		let e = this.dataView.getFloat64(this.pos, !0);
		return this.pos += 8, e;
	}
	readVarint(e) {
		let t = this.buf, n = t[this.pos++];
		if (n < 128) return n;
		let r = n & 127, i;
		return i = t[this.pos++], r |= (i & 127) << 7, i < 128 || (i = t[this.pos++], r |= (i & 127) << 14, i < 128) || (i = t[this.pos++], r |= (i & 127) << 21, i < 128) ? r : (i = t[this.pos], r |= (i & 15) << 28, _(r, e, this));
	}
	readSVarint() {
		let e = this.readVarint();
		return e % 2 == 1 ? (e + 1) / -2 : e / 2;
	}
	readBoolean() {
		return !!this.readVarint();
	}
	readString() {
		let e = this.readVarint() + this.pos, t = this.pos;
		return this.pos = e, e - t >= u && d ? d.decode(this.buf.subarray(t, e)) : y(this.buf, t, e);
	}
	readBytes() {
		let e = this.readVarint() + this.pos, t = this.buf.subarray(this.pos, e);
		return this.pos = e, t;
	}
	readPackedVarint(e = [], t) {
		let n = this.readPackedEnd();
		for (; this.pos < n;) e.push(this.readVarint(t));
		return e;
	}
	readPackedSVarint(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readSVarint());
		return e;
	}
	readPackedBoolean(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readBoolean());
		return e;
	}
	readPackedFloat(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readFloat());
		return e;
	}
	readPackedDouble(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readDouble());
		return e;
	}
	readPackedFixed32(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readFixed32());
		return e;
	}
	readPackedSFixed32(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readSFixed32());
		return e;
	}
	readPackedFixed64(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readFixed64());
		return e;
	}
	readPackedSFixed64(e = []) {
		let t = this.readPackedEnd();
		for (; this.pos < t;) e.push(this.readSFixed64());
		return e;
	}
	readPackedEnd() {
		return this.type === m ? this.readVarint() + this.pos : this.pos + 1;
	}
	nextField(e = this.length) {
		if (this.pos === this._valueStart && this.skip(this.type), this.pos >= e) return 0;
		let t = this.readVarint();
		return this.type = t & 7, this._valueStart = this.pos, t >>> 3;
	}
	skip(e) {
		let t = e & 7;
		if (t === f) for (; this.buf[this.pos++] > 127;);
		else if (t === m) this.pos = this.readVarint() + this.pos;
		else if (t === h) this.pos += 4;
		else if (t === p) this.pos += 8;
		else throw Error(`Unimplemented type: ${t}`);
	}
};
function _(e, t, n) {
	let r = n.buf, i, a;
	if (a = r[n.pos++], i = (a & 112) >> 4, a < 128 || (a = r[n.pos++], i |= (a & 127) << 3, a < 128) || (a = r[n.pos++], i |= (a & 127) << 10, a < 128) || (a = r[n.pos++], i |= (a & 127) << 17, a < 128) || (a = r[n.pos++], i |= (a & 127) << 24, a < 128) || (a = r[n.pos++], i |= (a & 1) << 31, a < 128)) return v(e, i, t);
	throw Error("Expected varint not more than 10 bytes");
}
function v(e, t, n) {
	return n ? t * 4294967296 + (e >>> 0) : (t >>> 0) * 4294967296 + (e >>> 0);
}
function y(e, t, n) {
	let r = "", i = t;
	for (; i < n;) {
		let t = e[i], a = null, o = t > 239 ? 4 : t > 223 ? 3 : t > 191 ? 2 : 1;
		if (i + o > n) break;
		let s, c, l;
		o === 1 ? t < 128 && (a = t) : o === 2 ? (s = e[i + 1], (s & 192) == 128 && (a = (t & 31) << 6 | s & 63, a <= 127 && (a = null))) : o === 3 ? (s = e[i + 1], c = e[i + 2], (s & 192) == 128 && (c & 192) == 128 && (a = (t & 15) << 12 | (s & 63) << 6 | c & 63, (a <= 2047 || a >= 55296 && a <= 57343) && (a = null))) : o === 4 && (s = e[i + 1], c = e[i + 2], l = e[i + 3], (s & 192) == 128 && (c & 192) == 128 && (l & 192) == 128 && (a = (t & 15) << 18 | (s & 63) << 12 | (c & 63) << 6 | l & 63, (a <= 65535 || a >= 1114112) && (a = null))), a === null ? (a = 65533, o = 1) : a > 65535 && (a -= 65536, r += String.fromCharCode(a >>> 10 & 1023 | 55296), a = 56320 | a & 1023), r += String.fromCharCode(a), i += o;
	}
	return r;
}
//#endregion
//#region node_modules/@mapbox/vector-tile/node_modules/@mapbox/point-geometry/index.js
function b(e, t) {
	this.x = e, this.y = t;
}
b.prototype = {
	clone() {
		return new b(this.x, this.y);
	},
	add(e) {
		return this.clone()._add(e);
	},
	sub(e) {
		return this.clone()._sub(e);
	},
	multByPoint(e) {
		return this.clone()._multByPoint(e);
	},
	divByPoint(e) {
		return this.clone()._divByPoint(e);
	},
	mult(e) {
		return this.clone()._mult(e);
	},
	div(e) {
		return this.clone()._div(e);
	},
	rotate(e) {
		return this.clone()._rotate(e);
	},
	rotateAround(e, t) {
		return this.clone()._rotateAround(e, t);
	},
	matMult(e) {
		return this.clone()._matMult(e);
	},
	unit() {
		return this.clone()._unit();
	},
	perp() {
		return this.clone()._perp();
	},
	round() {
		return this.clone()._round();
	},
	mag() {
		return Math.sqrt(this.x * this.x + this.y * this.y);
	},
	equals(e) {
		return this.x === e.x && this.y === e.y;
	},
	dist(e) {
		return Math.sqrt(this.distSqr(e));
	},
	distSqr(e) {
		let t = e.x - this.x, n = e.y - this.y;
		return t * t + n * n;
	},
	angle() {
		return Math.atan2(this.y, this.x);
	},
	angleTo(e) {
		return Math.atan2(this.y - e.y, this.x - e.x);
	},
	angleWith(e) {
		return this.angleWithSep(e.x, e.y);
	},
	angleWithSep(e, t) {
		return Math.atan2(this.x * t - this.y * e, this.x * e + this.y * t);
	},
	_matMult(e) {
		let t = e[0] * this.x + e[1] * this.y, n = e[2] * this.x + e[3] * this.y;
		return this.x = t, this.y = n, this;
	},
	_add(e) {
		return this.x += e.x, this.y += e.y, this;
	},
	_sub(e) {
		return this.x -= e.x, this.y -= e.y, this;
	},
	_mult(e) {
		return this.x *= e, this.y *= e, this;
	},
	_div(e) {
		return this.x /= e, this.y /= e, this;
	},
	_multByPoint(e) {
		return this.x *= e.x, this.y *= e.y, this;
	},
	_divByPoint(e) {
		return this.x /= e.x, this.y /= e.y, this;
	},
	_unit() {
		return this._div(this.mag()), this;
	},
	_perp() {
		let e = this.y;
		return this.y = this.x, this.x = -e, this;
	},
	_rotate(e) {
		let t = Math.cos(e), n = Math.sin(e), r = t * this.x - n * this.y, i = n * this.x + t * this.y;
		return this.x = r, this.y = i, this;
	},
	_rotateAround(e, t) {
		let n = Math.cos(e), r = Math.sin(e), i = t.x + n * (this.x - t.x) - r * (this.y - t.y), a = t.y + r * (this.x - t.x) + n * (this.y - t.y);
		return this.x = i, this.y = a, this;
	},
	_round() {
		return this.x = Math.round(this.x), this.y = Math.round(this.y), this;
	},
	constructor: b
}, b.convert = function(e) {
	if (e instanceof b) return e;
	if (Array.isArray(e)) return new b(+e[0], +e[1]);
	if (e.x !== void 0 && e.y !== void 0) return new b(+e.x, +e.y);
	throw Error("Expected [x, y] or {x, y} point format");
};
//#endregion
//#region node_modules/@mapbox/vector-tile/index.js
var x = class {
	constructor(e, t, n, r, i) {
		for (this.properties = Object.create(null), this.extent = n, this.type = 0, this.id = void 0, this._pbf = e, this._geometry = -1, this._keys = r, this._values = i; e.pos < t;) {
			let t = e.readVarint();
			if (t === 8) this.id = e.readVarint();
			else if (t === 18) {
				let t = e.readVarint() + e.pos;
				for (; e.pos < t;) {
					let t = r[e.readVarint()], n = i[e.readVarint()];
					this.properties[t] = n;
				}
			} else t === 24 ? this.type = e.readVarint() : (t === 34 && (this._geometry = e.pos), e.skip(t));
		}
	}
	loadGeometry() {
		if (this._geometry < 0) throw Error("feature has no geometry");
		let e = this._pbf;
		e.pos = this._geometry;
		let t = e.readVarint() + e.pos, n = [], r, i = 1, a = 0, o = 0, s = 0;
		for (; e.pos < t;) {
			if (a <= 0) {
				let t = e.readVarint();
				if (i = t & 7, a = t >> 3, a === 0) continue;
			}
			if (a--, i === 1) o += e.readSVarint(), s += e.readSVarint(), r && n.push(r), r = [new b(o, s)];
			else if (i === 2) o += e.readSVarint(), s += e.readSVarint(), r && r.push(new b(o, s));
			else if (i === 7) r && r.push(r[0].clone());
			else throw Error(`unknown command ${i}`);
		}
		return r && n.push(r), n;
	}
	bbox() {
		if (this._geometry < 0) throw Error("feature has no geometry");
		let e = this._pbf;
		e.pos = this._geometry;
		let t = e.readVarint() + e.pos, n = 1, r = 0, i = 0, a = 0, o = Infinity, s = -Infinity, c = Infinity, l = -Infinity;
		for (; e.pos < t;) {
			if (r <= 0) {
				let t = e.readVarint();
				if (n = t & 7, r = t >> 3, r === 0) continue;
			}
			if (r--, n === 1 || n === 2) i += e.readSVarint(), a += e.readSVarint(), i < o && (o = i), i > s && (s = i), a < c && (c = a), a > l && (l = a);
			else if (n !== 7) throw Error(`unknown command ${n}`);
		}
		return [
			o,
			c,
			s,
			l
		];
	}
	toGeoJSON(e, t, n) {
		let r = this.extent * 2 ** n, i = this.extent * e, a = this.extent * t, o = this.loadGeometry();
		function s(e) {
			return [(e.x + i) * 360 / r - 180, 360 / Math.PI * Math.atan(Math.exp((1 - (e.y + a) * 2 / r) * Math.PI)) - 90];
		}
		function c(e) {
			return e.map(s);
		}
		let l;
		if (this.type === 1) {
			let e = [];
			for (let t of o) e.push(t[0]);
			let t = c(e);
			l = e.length === 1 ? {
				type: "Point",
				coordinates: t[0]
			} : {
				type: "MultiPoint",
				coordinates: t
			};
		} else if (this.type === 2) {
			let e = o.map(c);
			l = e.length === 1 ? {
				type: "LineString",
				coordinates: e[0]
			} : {
				type: "MultiLineString",
				coordinates: e
			};
		} else if (this.type === 3) {
			let e = S(o), t = [];
			for (let n of e) t.push(n.map(c));
			l = t.length === 1 ? {
				type: "Polygon",
				coordinates: t[0]
			} : {
				type: "MultiPolygon",
				coordinates: t
			};
		} else throw Error("unknown feature type");
		let u = {
			type: "Feature",
			geometry: l,
			properties: this.properties
		};
		return this.id != null && (u.id = this.id), u;
	}
};
x.types = [
	"Unknown",
	"Point",
	"LineString",
	"Polygon"
];
function S(e) {
	let t = e.length;
	if (t <= 1) return [e];
	let n = [], r, i;
	for (let a = 0; a < t; a++) {
		let t = C(e[a]);
		t !== 0 && (i === void 0 && (i = t < 0), i === t < 0 ? (r && n.push(r), r = [e[a]]) : r && r.push(e[a]));
	}
	return r && n.push(r), n;
}
function C(e) {
	let t = 0;
	for (let n = 0, r = e.length, i = r - 1, a, o; n < r; i = n++) a = e[n], o = e[i], t += (o.x - a.x) * (a.y + o.y);
	return t;
}
var w = class {
	constructor(e, t) {
		for (this.version = 1, this.name = "", this.extent = 4096, this.length = 0, this._pbf = e, this._keys = [], this._values = [], this._features = [], t === void 0 && (t = e.length); e.pos < t;) {
			let t = e.readVarint();
			t === 10 ? this.name = e.readString() : t === 18 ? (this._features.push(e.pos), e.skip(t)) : t === 26 ? this._keys.push(e.readString()) : t === 34 ? this._values.push(T(e)) : t === 40 ? this.extent = e.readVarint() : t === 120 ? this.version = e.readVarint() : e.skip(t);
		}
		this.length = this._features.length;
	}
	feature(e) {
		if (e < 0 || e >= this._features.length) throw Error("feature index out of bounds");
		this._pbf.pos = this._features[e];
		let t = this._pbf.readVarint() + this._pbf.pos;
		return new x(this._pbf, t, this.extent, this._keys, this._values);
	}
};
function T(e) {
	let t = null, n = e.readVarint() + e.pos;
	for (; e.pos < n;) {
		let n = e.readVarint();
		t = n === 10 ? e.readString() : n === 21 ? e.readFloat() : n === 25 ? e.readDouble() : n === 32 ? e.readVarint(!0) : n === 40 ? e.readVarint() : n === 48 ? e.readSVarint() : n === 56 ? e.readBoolean() : (e.skip(n), null);
	}
	if (t == null) throw Error("unknown feature value");
	return t;
}
var E = class {
	constructor(e, t = e.length) {
		let n = Object.create(null);
		for (; e.pos < t;) {
			let t = e.readVarint();
			if (t === 26) {
				let t = new w(e, e.readVarint() + e.pos);
				t.length && (n[t.name] = t);
			} else e.skip(t);
		}
		this.layers = n;
	}
}, D = /* @__PURE__ */ c((/* @__PURE__ */ o(((e, t, n) => {
	(function(n, r) {
		typeof e == "object" && t !== void 0 ? t.exports = r() : typeof define == "function" && define.amd ? define(r) : (n = typeof globalThis < "u" ? globalThis : n || self, n.polygonClipping = r());
	})(n, (function() {
		function e(e, t) {
			var n = {
				label: 0,
				sent: function() {
					if (a[0] & 1) throw a[1];
					return a[1];
				},
				trys: [],
				ops: []
			}, r, i, a, o = {
				next: s(0),
				throw: s(1),
				return: s(2)
			};
			return typeof Symbol == "function" && (o[Symbol.iterator] = function() {
				return this;
			}), o;
			function s(e) {
				return function(t) {
					return c([e, t]);
				};
			}
			function c(o) {
				if (r) throw TypeError("Generator is already executing.");
				for (; n;) try {
					if (r = 1, i && (a = o[0] & 2 ? i.return : o[0] ? i.throw || ((a = i.return) && a.call(i), 0) : i.next) && !(a = a.call(i, o[1])).done) return a;
					switch (i = 0, a && (o = [o[0] & 2, a.value]), o[0]) {
						case 0:
						case 1:
							a = o;
							break;
						case 4: return n.label++, {
							value: o[1],
							done: !1
						};
						case 5:
							n.label++, i = o[1], o = [0];
							continue;
						case 7:
							o = n.ops.pop(), n.trys.pop();
							continue;
						default:
							if (a = n.trys, !(a = a.length > 0 && a[a.length - 1]) && (o[0] === 6 || o[0] === 2)) {
								n = 0;
								continue;
							}
							if (o[0] === 3 && (!a || o[1] > a[0] && o[1] < a[3])) {
								n.label = o[1];
								break;
							}
							if (o[0] === 6 && n.label < a[1]) {
								n.label = a[1], a = o;
								break;
							}
							if (a && n.label < a[2]) {
								n.label = a[2], n.ops.push(o);
								break;
							}
							a[2] && n.ops.pop(), n.trys.pop();
							continue;
					}
					o = t.call(e, n);
				} catch (e) {
					o = [6, e], i = 0;
				} finally {
					r = a = 0;
				}
				if (o[0] & 5) throw o[1];
				return {
					value: o[0] ? o[1] : void 0,
					done: !0
				};
			}
		}
		var t = function() {
			function e(e, t) {
				this.next = null, this.key = e, this.data = t, this.left = null, this.right = null;
			}
			return e;
		}();
		function n(e, t) {
			return e > t ? 1 : e < t ? -1 : 0;
		}
		function r(e, n, r) {
			for (var i = new t(null, null), a = i, o = i;;) {
				var s = r(e, n.key);
				if (s < 0) {
					if (n.left === null) break;
					if (r(e, n.left.key) < 0) {
						var c = n.left;
						if (n.left = c.right, c.right = n, n = c, n.left === null) break;
					}
					o.left = n, o = n, n = n.left;
				} else if (s > 0) {
					if (n.right === null) break;
					if (r(e, n.right.key) > 0) {
						var c = n.right;
						if (n.right = c.left, c.left = n, n = c, n.right === null) break;
					}
					a.right = n, a = n, n = n.right;
				} else break;
			}
			return a.right = n.left, o.left = n.right, n.left = i.right, n.right = i.left, n;
		}
		function i(e, n, i, a) {
			var o = new t(e, n);
			if (i === null) return o.left = o.right = null, o;
			i = r(e, i, a);
			var s = a(e, i.key);
			return s < 0 ? (o.left = i.left, o.right = i, i.left = null) : s >= 0 && (o.right = i.right, o.left = i, i.right = null), o;
		}
		function a(e, t, n) {
			var i = null, a = null;
			if (t) {
				t = r(e, t, n);
				var o = n(t.key, e);
				o === 0 ? (i = t.left, a = t.right) : o < 0 ? (a = t.right, t.right = null, i = t) : (i = t.left, t.left = null, a = t);
			}
			return {
				left: i,
				right: a
			};
		}
		function o(e, t, n) {
			return t === null ? e : (e === null || (t = r(e.key, t, n), t.left = e), t);
		}
		function s(e, t, n, r, i) {
			if (e) {
				r("" + t + (n ? "└── " : "├── ") + i(e) + "\n");
				var a = t + (n ? "    " : "│   ");
				e.left && s(e.left, a, !1, r, i), e.right && s(e.right, a, !0, r, i);
			}
		}
		var c = function() {
			function c(e) {
				e === void 0 && (e = n), this._root = null, this._size = 0, this._comparator = e;
			}
			return c.prototype.insert = function(e, t) {
				return this._size++, this._root = i(e, t, this._root, this._comparator);
			}, c.prototype.add = function(e, n) {
				var i = new t(e, n);
				this._root === null && (i.left = i.right = null, this._size++, this._root = i);
				var a = this._comparator, o = r(e, this._root, a), s = a(e, o.key);
				return s === 0 ? this._root = o : (s < 0 ? (i.left = o.left, i.right = o, o.left = null) : s > 0 && (i.right = o.right, i.left = o, o.right = null), this._size++, this._root = i), this._root;
			}, c.prototype.remove = function(e) {
				this._root = this._remove(e, this._root, this._comparator);
			}, c.prototype._remove = function(e, t, n) {
				var i;
				return t === null ? null : (t = r(e, t, n), n(e, t.key) === 0 ? (t.left === null ? i = t.right : (i = r(e, t.left, n), i.right = t.right), this._size--, i) : t);
			}, c.prototype.pop = function() {
				var e = this._root;
				if (e) {
					for (; e.left;) e = e.left;
					return this._root = r(e.key, this._root, this._comparator), this._root = this._remove(e.key, this._root, this._comparator), {
						key: e.key,
						data: e.data
					};
				}
				return null;
			}, c.prototype.findStatic = function(e) {
				for (var t = this._root, n = this._comparator; t;) {
					var r = n(e, t.key);
					if (r === 0) return t;
					t = r < 0 ? t.left : t.right;
				}
				return null;
			}, c.prototype.find = function(e) {
				return this._root && (this._root = r(e, this._root, this._comparator), this._comparator(e, this._root.key) !== 0) ? null : this._root;
			}, c.prototype.contains = function(e) {
				for (var t = this._root, n = this._comparator; t;) {
					var r = n(e, t.key);
					if (r === 0) return !0;
					t = r < 0 ? t.left : t.right;
				}
				return !1;
			}, c.prototype.forEach = function(e, t) {
				for (var n = this._root, r = [], i = !1; !i;) n === null ? r.length === 0 ? i = !0 : (n = r.pop(), e.call(t, n), n = n.right) : (r.push(n), n = n.left);
				return this;
			}, c.prototype.range = function(e, t, n, r) {
				for (var i = [], a = this._comparator, o = this._root, s; i.length !== 0 || o;) if (o) i.push(o), o = o.left;
				else {
					if (o = i.pop(), s = a(o.key, t), s > 0) break;
					if (a(o.key, e) >= 0 && n.call(r, o)) return this;
					o = o.right;
				}
				return this;
			}, c.prototype.keys = function() {
				var e = [];
				return this.forEach(function(t) {
					var n = t.key;
					return e.push(n);
				}), e;
			}, c.prototype.values = function() {
				var e = [];
				return this.forEach(function(t) {
					var n = t.data;
					return e.push(n);
				}), e;
			}, c.prototype.min = function() {
				return this._root ? this.minNode(this._root).key : null;
			}, c.prototype.max = function() {
				return this._root ? this.maxNode(this._root).key : null;
			}, c.prototype.minNode = function(e) {
				if (e === void 0 && (e = this._root), e) for (; e.left;) e = e.left;
				return e;
			}, c.prototype.maxNode = function(e) {
				if (e === void 0 && (e = this._root), e) for (; e.right;) e = e.right;
				return e;
			}, c.prototype.at = function(e) {
				for (var t = this._root, n = !1, r = 0, i = []; !n;) if (t) i.push(t), t = t.left;
				else if (i.length > 0) {
					if (t = i.pop(), r === e) return t;
					r++, t = t.right;
				} else n = !0;
				return null;
			}, c.prototype.next = function(e) {
				var t = this._root, n = null;
				if (e.right) {
					for (n = e.right; n.left;) n = n.left;
					return n;
				}
				for (var r = this._comparator; t;) {
					var i = r(e.key, t.key);
					if (i === 0) break;
					i < 0 ? (n = t, t = t.left) : t = t.right;
				}
				return n;
			}, c.prototype.prev = function(e) {
				var t = this._root, n = null;
				if (e.left !== null) {
					for (n = e.left; n.right;) n = n.right;
					return n;
				}
				for (var r = this._comparator; t;) {
					var i = r(e.key, t.key);
					if (i === 0) break;
					i < 0 ? t = t.left : (n = t, t = t.right);
				}
				return n;
			}, c.prototype.clear = function() {
				return this._root = null, this._size = 0, this;
			}, c.prototype.toList = function() {
				return d(this._root);
			}, c.prototype.load = function(e, t, n) {
				t === void 0 && (t = []), n === void 0 && (n = !1);
				var r = e.length, i = this._comparator;
				if (n && m(e, t, 0, r - 1, i), this._root === null) this._root = l(e, t, 0, r), this._size = r;
				else {
					var a = p(this.toList(), u(e, t), i);
					r = this._size + r, this._root = f({ head: a }, 0, r);
				}
				return this;
			}, c.prototype.isEmpty = function() {
				return this._root === null;
			}, Object.defineProperty(c.prototype, "size", {
				get: function() {
					return this._size;
				},
				enumerable: !0,
				configurable: !0
			}), Object.defineProperty(c.prototype, "root", {
				get: function() {
					return this._root;
				},
				enumerable: !0,
				configurable: !0
			}), c.prototype.toString = function(e) {
				e === void 0 && (e = function(e) {
					return String(e.key);
				});
				var t = [];
				return s(this._root, "", !0, function(e) {
					return t.push(e);
				}, e), t.join("");
			}, c.prototype.update = function(e, t, n) {
				var r = this._comparator, s = a(e, this._root, r), c = s.left, l = s.right;
				r(e, t) < 0 ? l = i(t, n, l, r) : c = i(t, n, c, r), this._root = o(c, l, r);
			}, c.prototype.split = function(e) {
				return a(e, this._root, this._comparator);
			}, c.prototype[Symbol.iterator] = function() {
				var t, n, r;
				return e(this, function(e) {
					switch (e.label) {
						case 0: t = this._root, n = [], r = !1, e.label = 1;
						case 1: return r ? [3, 6] : t === null ? [3, 2] : (n.push(t), t = t.left, [3, 5]);
						case 2: return n.length === 0 ? [3, 4] : (t = n.pop(), [4, t]);
						case 3: return e.sent(), t = t.right, [3, 5];
						case 4: r = !0, e.label = 5;
						case 5: return [3, 1];
						case 6: return [2];
					}
				});
			}, c;
		}();
		function l(e, n, r, i) {
			var a = i - r;
			if (a > 0) {
				var o = r + Math.floor(a / 2), s = e[o], c = n[o], u = new t(s, c);
				return u.left = l(e, n, r, o), u.right = l(e, n, o + 1, i), u;
			}
			return null;
		}
		function u(e, n) {
			for (var r = new t(null, null), i = r, a = 0; a < e.length; a++) i = i.next = new t(e[a], n[a]);
			return i.next = null, r.next;
		}
		function d(e) {
			for (var n = e, r = [], i = !1, a = new t(null, null), o = a; !i;) n ? (r.push(n), n = n.left) : r.length > 0 ? (n = o = o.next = r.pop(), n = n.right) : i = !0;
			return o.next = null, a.next;
		}
		function f(e, t, n) {
			var r = n - t;
			if (r > 0) {
				var i = t + Math.floor(r / 2), a = f(e, t, i), o = e.head;
				return o.left = a, e.head = e.head.next, o.right = f(e, i + 1, n), o;
			}
			return null;
		}
		function p(e, n, r) {
			for (var i = new t(null, null), a = i, o = e, s = n; o !== null && s !== null;) r(o.key, s.key) < 0 ? (a.next = o, o = o.next) : (a.next = s, s = s.next), a = a.next;
			return o === null ? s !== null && (a.next = s) : a.next = o, i.next;
		}
		function m(e, t, n, r, i) {
			if (!(n >= r)) {
				for (var a = e[n + r >> 1], o = n - 1, s = r + 1;;) {
					do
						o++;
					while (i(e[o], a) < 0);
					do
						s--;
					while (i(e[s], a) > 0);
					if (o >= s) break;
					var c = e[o];
					e[o] = e[s], e[s] = c, c = t[o], t[o] = t[s], t[s] = c;
				}
				m(e, t, n, s, i), m(e, t, s + 1, r, i);
			}
		}
		let h = (e, t) => e.ll.x <= t.x && t.x <= e.ur.x && e.ll.y <= t.y && t.y <= e.ur.y, g = (e, t) => {
			if (t.ur.x < e.ll.x || e.ur.x < t.ll.x || t.ur.y < e.ll.y || e.ur.y < t.ll.y) return null;
			let n = e.ll.x < t.ll.x ? t.ll.x : e.ll.x, r = e.ur.x < t.ur.x ? e.ur.x : t.ur.x, i = e.ll.y < t.ll.y ? t.ll.y : e.ll.y, a = e.ur.y < t.ur.y ? e.ur.y : t.ur.y;
			return {
				ll: {
					x: n,
					y: i
				},
				ur: {
					x: r,
					y: a
				}
			};
		}, _ = 2 ** -52;
		_ === void 0 && (_ = 2 ** -52);
		let v = _ * _, y = (e, t) => {
			if (-_ < e && e < _ && -_ < t && t < _) return 0;
			let n = e - t;
			return n * n < v * e * t ? 0 : e < t ? -1 : 1;
		};
		class b {
			constructor() {
				this.reset();
			}
			reset() {
				this.xRounder = new x(), this.yRounder = new x();
			}
			round(e, t) {
				return {
					x: this.xRounder.round(e),
					y: this.yRounder.round(t)
				};
			}
		}
		class x {
			constructor() {
				this.tree = new c(), this.round(0);
			}
			round(e) {
				let t = this.tree.add(e), n = this.tree.prev(t);
				if (n !== null && y(t.key, n.key) === 0) return this.tree.remove(e), n.key;
				let r = this.tree.next(t);
				return r !== null && y(t.key, r.key) === 0 ? (this.tree.remove(e), r.key) : e;
			}
		}
		let S = new b(), C = 134217729;
		function w(e, t, n, r, i) {
			let a, o, s, c, l = t[0], u = r[0], d = 0, f = 0;
			u > l == u > -l ? (a = l, l = t[++d]) : (a = u, u = r[++f]);
			let p = 0;
			if (d < e && f < n) for (u > l == u > -l ? (o = l + a, s = a - (o - l), l = t[++d]) : (o = u + a, s = a - (o - u), u = r[++f]), a = o, s !== 0 && (i[p++] = s); d < e && f < n;) u > l == u > -l ? (o = a + l, c = o - a, s = a - (o - c) + (l - c), l = t[++d]) : (o = a + u, c = o - a, s = a - (o - c) + (u - c), u = r[++f]), a = o, s !== 0 && (i[p++] = s);
			for (; d < e;) o = a + l, c = o - a, s = a - (o - c) + (l - c), l = t[++d], a = o, s !== 0 && (i[p++] = s);
			for (; f < n;) o = a + u, c = o - a, s = a - (o - c) + (u - c), u = r[++f], a = o, s !== 0 && (i[p++] = s);
			return (a !== 0 || p === 0) && (i[p++] = a), p;
		}
		function T(e, t) {
			let n = t[0];
			for (let r = 1; r < e; r++) n += t[r];
			return n;
		}
		function E(e) {
			return new Float64Array(e);
		}
		let D = E(4), O = E(8), k = E(12), A = E(16), j = E(4);
		function M(e, t, n, r, i, a, o) {
			let s, c, l, u, d, f, p, m, h, g, _, v, y, b, x, S, E, M, N = e - i, P = n - i, F = t - a, I = r - a;
			b = N * I, f = C * N, p = f - (f - N), m = N - p, f = C * I, h = f - (f - I), g = I - h, x = m * g - (b - p * h - m * h - p * g), S = F * P, f = C * F, p = f - (f - F), m = F - p, f = C * P, h = f - (f - P), g = P - h, E = m * g - (S - p * h - m * h - p * g), _ = x - E, d = x - _, D[0] = x - (_ + d) + (d - E), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, D[1] = y - (_ + d) + (d - S), M = v + _, d = M - v, D[2] = v - (M - d) + (_ - d), D[3] = M;
			let L = T(4, D), R = 22204460492503146e-32 * o;
			if (L >= R || -L >= R || (d = e - N, s = e - (N + d) + (d - i), d = n - P, l = n - (P + d) + (d - i), d = t - F, c = t - (F + d) + (d - a), d = r - I, u = r - (I + d) + (d - a), s === 0 && c === 0 && l === 0 && u === 0) || (R = 11093356479670487e-47 * o + 33306690738754706e-32 * Math.abs(L), L += N * u + I * s - (F * l + P * c), L >= R || -L >= R)) return L;
			b = s * I, f = C * s, p = f - (f - s), m = s - p, f = C * I, h = f - (f - I), g = I - h, x = m * g - (b - p * h - m * h - p * g), S = c * P, f = C * c, p = f - (f - c), m = c - p, f = C * P, h = f - (f - P), g = P - h, E = m * g - (S - p * h - m * h - p * g), _ = x - E, d = x - _, j[0] = x - (_ + d) + (d - E), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, j[1] = y - (_ + d) + (d - S), M = v + _, d = M - v, j[2] = v - (M - d) + (_ - d), j[3] = M;
			let z = w(4, D, 4, j, O);
			b = N * u, f = C * N, p = f - (f - N), m = N - p, f = C * u, h = f - (f - u), g = u - h, x = m * g - (b - p * h - m * h - p * g), S = F * l, f = C * F, p = f - (f - F), m = F - p, f = C * l, h = f - (f - l), g = l - h, E = m * g - (S - p * h - m * h - p * g), _ = x - E, d = x - _, j[0] = x - (_ + d) + (d - E), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, j[1] = y - (_ + d) + (d - S), M = v + _, d = M - v, j[2] = v - (M - d) + (_ - d), j[3] = M;
			let B = w(z, O, 4, j, k);
			b = s * u, f = C * s, p = f - (f - s), m = s - p, f = C * u, h = f - (f - u), g = u - h, x = m * g - (b - p * h - m * h - p * g), S = c * l, f = C * c, p = f - (f - c), m = c - p, f = C * l, h = f - (f - l), g = l - h, E = m * g - (S - p * h - m * h - p * g), _ = x - E, d = x - _, j[0] = x - (_ + d) + (d - E), v = b + _, d = v - b, y = b - (v - d) + (_ - d), _ = y - S, d = y - _, j[1] = y - (_ + d) + (d - S), M = v + _, d = M - v, j[2] = v - (M - d) + (_ - d), j[3] = M;
			let V = w(B, k, 4, j, A);
			return A[V - 1];
		}
		function N(e, t, n, r, i, a) {
			let o = (t - a) * (n - i), s = (e - i) * (r - a), c = o - s, l = Math.abs(o + s);
			return Math.abs(c) >= 33306690738754716e-32 * l ? c : -M(e, t, n, r, i, a, l);
		}
		let P = (e, t) => e.x * t.y - e.y * t.x, F = (e, t) => e.x * t.x + e.y * t.y, I = (e, t, n) => {
			let r = N(e.x, e.y, t.x, t.y, n.x, n.y);
			return r > 0 ? -1 : +(r < 0);
		}, L = (e) => Math.sqrt(F(e, e)), R = (e, t, n) => {
			let r = {
				x: t.x - e.x,
				y: t.y - e.y
			}, i = {
				x: n.x - e.x,
				y: n.y - e.y
			};
			return P(i, r) / L(i) / L(r);
		}, z = (e, t, n) => {
			let r = {
				x: t.x - e.x,
				y: t.y - e.y
			}, i = {
				x: n.x - e.x,
				y: n.y - e.y
			};
			return F(i, r) / L(i) / L(r);
		}, B = (e, t, n) => t.y === 0 ? null : {
			x: e.x + t.x / t.y * (n - e.y),
			y: n
		}, V = (e, t, n) => t.x === 0 ? null : {
			x: n,
			y: e.y + t.y / t.x * (n - e.x)
		}, H = (e, t, n, r) => {
			if (t.x === 0) return V(n, r, e.x);
			if (r.x === 0) return V(e, t, n.x);
			if (t.y === 0) return B(n, r, e.y);
			if (r.y === 0) return B(e, t, n.y);
			let i = P(t, r);
			if (i == 0) return null;
			let a = {
				x: n.x - e.x,
				y: n.y - e.y
			}, o = P(a, t) / i, s = P(a, r) / i, c = e.x + s * t.x, l = n.x + o * r.x, u = e.y + s * t.y, d = n.y + o * r.y;
			return {
				x: (c + l) / 2,
				y: (u + d) / 2
			};
		};
		class U {
			static compare(e, t) {
				let n = U.comparePoints(e.point, t.point);
				return n === 0 ? (e.point !== t.point && e.link(t), e.isLeft === t.isLeft ? G.compare(e.segment, t.segment) : e.isLeft ? 1 : -1) : n;
			}
			static comparePoints(e, t) {
				return e.x < t.x ? -1 : e.x > t.x ? 1 : e.y < t.y ? -1 : +(e.y > t.y);
			}
			constructor(e, t) {
				e.events === void 0 ? e.events = [this] : e.events.push(this), this.point = e, this.isLeft = t;
			}
			link(e) {
				if (e.point === this.point) throw Error("Tried to link already linked events");
				let t = e.point.events;
				for (let e = 0, n = t.length; e < n; e++) {
					let n = t[e];
					this.point.events.push(n), n.point = this.point;
				}
				this.checkForConsuming();
			}
			checkForConsuming() {
				let e = this.point.events.length;
				for (let t = 0; t < e; t++) {
					let n = this.point.events[t];
					if (n.segment.consumedBy === void 0) for (let r = t + 1; r < e; r++) {
						let e = this.point.events[r];
						e.consumedBy === void 0 && n.otherSE.point.events === e.otherSE.point.events && n.segment.consume(e.segment);
					}
				}
			}
			getAvailableLinkedEvents() {
				let e = [];
				for (let t = 0, n = this.point.events.length; t < n; t++) {
					let n = this.point.events[t];
					n !== this && !n.segment.ringOut && n.segment.isInResult() && e.push(n);
				}
				return e;
			}
			getLeftmostComparator(e) {
				let t = /* @__PURE__ */ new Map(), n = (n) => {
					let r = n.otherSE;
					t.set(n, {
						sine: R(this.point, e.point, r.point),
						cosine: z(this.point, e.point, r.point)
					});
				};
				return (e, r) => {
					t.has(e) || n(e), t.has(r) || n(r);
					let { sine: i, cosine: a } = t.get(e), { sine: o, cosine: s } = t.get(r);
					return i >= 0 && o >= 0 ? a < s ? 1 : a > s ? -1 : 0 : i < 0 && o < 0 ? a < s ? -1 : +(a > s) : o < i ? -1 : +(o > i);
				};
			}
		}
		let W = 0;
		class G {
			static compare(e, t) {
				let n = e.leftSE.point.x, r = t.leftSE.point.x, i = e.rightSE.point.x, a = t.rightSE.point.x;
				if (a < n) return 1;
				if (i < r) return -1;
				let o = e.leftSE.point.y, s = t.leftSE.point.y, c = e.rightSE.point.y, l = t.rightSE.point.y;
				if (n < r) {
					if (s < o && s < c) return 1;
					if (s > o && s > c) return -1;
					let n = e.comparePoint(t.leftSE.point);
					if (n < 0) return 1;
					if (n > 0) return -1;
					let r = t.comparePoint(e.rightSE.point);
					return r === 0 ? -1 : r;
				}
				if (n > r) {
					if (o < s && o < l) return -1;
					if (o > s && o > l) return 1;
					let n = t.comparePoint(e.leftSE.point);
					if (n !== 0) return n;
					let r = e.comparePoint(t.rightSE.point);
					return r < 0 ? 1 : r > 0 ? -1 : 1;
				}
				if (o < s) return -1;
				if (o > s) return 1;
				if (i < a) {
					let n = t.comparePoint(e.rightSE.point);
					if (n !== 0) return n;
				}
				if (i > a) {
					let n = e.comparePoint(t.rightSE.point);
					if (n < 0) return 1;
					if (n > 0) return -1;
				}
				if (i !== a) {
					let e = c - o, t = i - n, u = l - s, d = a - r;
					if (e > t && u < d) return 1;
					if (e < t && u > d) return -1;
				}
				return i > a ? 1 : i < a || c < l ? -1 : c > l ? 1 : e.id < t.id ? -1 : +(e.id > t.id);
			}
			constructor(e, t, n, r) {
				this.id = ++W, this.leftSE = e, e.segment = this, e.otherSE = t, this.rightSE = t, t.segment = this, t.otherSE = e, this.rings = n, this.windings = r;
			}
			static fromRing(e, t, n) {
				let r, i, a, o = U.comparePoints(e, t);
				if (o < 0) r = e, i = t, a = 1;
				else if (o > 0) r = t, i = e, a = -1;
				else throw Error(`Tried to create degenerate segment at [${e.x}, ${e.y}]`);
				let s = new U(r, !0), c = new U(i, !1);
				return new G(s, c, [n], [a]);
			}
			replaceRightSE(e) {
				this.rightSE = e, this.rightSE.segment = this, this.rightSE.otherSE = this.leftSE, this.leftSE.otherSE = this.rightSE;
			}
			bbox() {
				let e = this.leftSE.point.y, t = this.rightSE.point.y;
				return {
					ll: {
						x: this.leftSE.point.x,
						y: e < t ? e : t
					},
					ur: {
						x: this.rightSE.point.x,
						y: e > t ? e : t
					}
				};
			}
			vector() {
				return {
					x: this.rightSE.point.x - this.leftSE.point.x,
					y: this.rightSE.point.y - this.leftSE.point.y
				};
			}
			isAnEndpoint(e) {
				return e.x === this.leftSE.point.x && e.y === this.leftSE.point.y || e.x === this.rightSE.point.x && e.y === this.rightSE.point.y;
			}
			comparePoint(e) {
				if (this.isAnEndpoint(e)) return 0;
				let t = this.leftSE.point, n = this.rightSE.point, r = this.vector();
				if (t.x === n.x) return e.x === t.x ? 0 : e.x < t.x ? 1 : -1;
				let i = (e.y - t.y) / r.y, a = t.x + i * r.x;
				if (e.x === a) return 0;
				let o = (e.x - t.x) / r.x, s = t.y + o * r.y;
				return e.y === s ? 0 : e.y < s ? -1 : 1;
			}
			getIntersection(e) {
				let t = this.bbox(), n = e.bbox(), r = g(t, n);
				if (r === null) return null;
				let i = this.leftSE.point, a = this.rightSE.point, o = e.leftSE.point, s = e.rightSE.point, c = h(t, o) && this.comparePoint(o) === 0, l = h(n, i) && e.comparePoint(i) === 0, u = h(t, s) && this.comparePoint(s) === 0, d = h(n, a) && e.comparePoint(a) === 0;
				if (l && c) return d && !u ? a : !d && u ? s : null;
				if (l) return u && i.x === s.x && i.y === s.y ? null : i;
				if (c) return d && a.x === o.x && a.y === o.y ? null : o;
				if (d && u) return null;
				if (d) return a;
				if (u) return s;
				let f = H(i, this.vector(), o, e.vector());
				return f === null || !h(r, f) ? null : S.round(f.x, f.y);
			}
			split(e) {
				let t = [], n = e.events !== void 0, r = new U(e, !0), i = new U(e, !1), a = this.rightSE;
				this.replaceRightSE(i), t.push(i), t.push(r);
				let o = new G(r, a, this.rings.slice(), this.windings.slice());
				return U.comparePoints(o.leftSE.point, o.rightSE.point) > 0 && o.swapEvents(), U.comparePoints(this.leftSE.point, this.rightSE.point) > 0 && this.swapEvents(), n && (r.checkForConsuming(), i.checkForConsuming()), t;
			}
			swapEvents() {
				let e = this.rightSE;
				this.rightSE = this.leftSE, this.leftSE = e, this.leftSE.isLeft = !0, this.rightSE.isLeft = !1;
				for (let e = 0, t = this.windings.length; e < t; e++) this.windings[e] *= -1;
			}
			consume(e) {
				let t = this, n = e;
				for (; t.consumedBy;) t = t.consumedBy;
				for (; n.consumedBy;) n = n.consumedBy;
				let r = G.compare(t, n);
				if (r !== 0) {
					if (r > 0) {
						let e = t;
						t = n, n = e;
					}
					if (t.prev === n) {
						let e = t;
						t = n, n = e;
					}
					for (let e = 0, r = n.rings.length; e < r; e++) {
						let r = n.rings[e], i = n.windings[e], a = t.rings.indexOf(r);
						a === -1 ? (t.rings.push(r), t.windings.push(i)) : t.windings[a] += i;
					}
					n.rings = null, n.windings = null, n.consumedBy = t, n.leftSE.consumedBy = t.leftSE, n.rightSE.consumedBy = t.rightSE;
				}
			}
			prevInResult() {
				return this._prevInResult === void 0 && (this._prevInResult = this.prev ? this.prev.isInResult() ? this.prev : this.prev.prevInResult() : null), this._prevInResult;
			}
			beforeState() {
				if (this._beforeState !== void 0) return this._beforeState;
				if (!this.prev) this._beforeState = {
					rings: [],
					windings: [],
					multiPolys: []
				};
				else {
					let e = this.prev.consumedBy || this.prev;
					this._beforeState = e.afterState();
				}
				return this._beforeState;
			}
			afterState() {
				if (this._afterState !== void 0) return this._afterState;
				let e = this.beforeState();
				this._afterState = {
					rings: e.rings.slice(0),
					windings: e.windings.slice(0),
					multiPolys: []
				};
				let t = this._afterState.rings, n = this._afterState.windings, r = this._afterState.multiPolys;
				for (let e = 0, r = this.rings.length; e < r; e++) {
					let r = this.rings[e], i = this.windings[e], a = t.indexOf(r);
					a === -1 ? (t.push(r), n.push(i)) : n[a] += i;
				}
				let i = [], a = [];
				for (let e = 0, r = t.length; e < r; e++) {
					if (n[e] === 0) continue;
					let r = t[e], o = r.poly;
					if (a.indexOf(o) === -1) {
						if (r.isExterior) i.push(o);
						else {
							a.indexOf(o) === -1 && a.push(o);
							let e = i.indexOf(r.poly);
							e !== -1 && i.splice(e, 1);
						}
					}
				}
				for (let e = 0, t = i.length; e < t; e++) {
					let t = i[e].multiPoly;
					r.indexOf(t) === -1 && r.push(t);
				}
				return this._afterState;
			}
			isInResult() {
				if (this.consumedBy) return !1;
				if (this._isInResult !== void 0) return this._isInResult;
				let e = this.beforeState().multiPolys, t = this.afterState().multiPolys;
				switch ($.type) {
					case "union": {
						let n = e.length === 0, r = t.length === 0;
						this._isInResult = n !== r;
						break;
					}
					case "intersection": {
						let n, r;
						e.length < t.length ? (n = e.length, r = t.length) : (n = t.length, r = e.length), this._isInResult = r === $.numMultiPolys && n < r;
						break;
					}
					case "xor": {
						let n = Math.abs(e.length - t.length);
						this._isInResult = n % 2 == 1;
						break;
					}
					case "difference": {
						let n = (e) => e.length === 1 && e[0].isSubject;
						this._isInResult = n(e) !== n(t);
						break;
					}
					default: throw Error(`Unrecognized operation type found ${$.type}`);
				}
				return this._isInResult;
			}
		}
		class K {
			constructor(e, t, n) {
				if (!Array.isArray(e) || e.length === 0 || (this.poly = t, this.isExterior = n, this.segments = [], typeof e[0][0] != "number" || typeof e[0][1] != "number")) throw Error("Input geometry is not a valid Polygon or MultiPolygon");
				let r = S.round(e[0][0], e[0][1]);
				this.bbox = {
					ll: {
						x: r.x,
						y: r.y
					},
					ur: {
						x: r.x,
						y: r.y
					}
				};
				let i = r;
				for (let t = 1, n = e.length; t < n; t++) {
					if (typeof e[t][0] != "number" || typeof e[t][1] != "number") throw Error("Input geometry is not a valid Polygon or MultiPolygon");
					let n = S.round(e[t][0], e[t][1]);
					(n.x !== i.x || n.y !== i.y) && (this.segments.push(G.fromRing(i, n, this)), n.x < this.bbox.ll.x && (this.bbox.ll.x = n.x), n.y < this.bbox.ll.y && (this.bbox.ll.y = n.y), n.x > this.bbox.ur.x && (this.bbox.ur.x = n.x), n.y > this.bbox.ur.y && (this.bbox.ur.y = n.y), i = n);
				}
				(r.x !== i.x || r.y !== i.y) && this.segments.push(G.fromRing(i, r, this));
			}
			getSweepEvents() {
				let e = [];
				for (let t = 0, n = this.segments.length; t < n; t++) {
					let n = this.segments[t];
					e.push(n.leftSE), e.push(n.rightSE);
				}
				return e;
			}
		}
		class q {
			constructor(e, t) {
				if (!Array.isArray(e)) throw Error("Input geometry is not a valid Polygon or MultiPolygon");
				this.exteriorRing = new K(e[0], this, !0), this.bbox = {
					ll: {
						x: this.exteriorRing.bbox.ll.x,
						y: this.exteriorRing.bbox.ll.y
					},
					ur: {
						x: this.exteriorRing.bbox.ur.x,
						y: this.exteriorRing.bbox.ur.y
					}
				}, this.interiorRings = [];
				for (let t = 1, n = e.length; t < n; t++) {
					let n = new K(e[t], this, !1);
					n.bbox.ll.x < this.bbox.ll.x && (this.bbox.ll.x = n.bbox.ll.x), n.bbox.ll.y < this.bbox.ll.y && (this.bbox.ll.y = n.bbox.ll.y), n.bbox.ur.x > this.bbox.ur.x && (this.bbox.ur.x = n.bbox.ur.x), n.bbox.ur.y > this.bbox.ur.y && (this.bbox.ur.y = n.bbox.ur.y), this.interiorRings.push(n);
				}
				this.multiPoly = t;
			}
			getSweepEvents() {
				let e = this.exteriorRing.getSweepEvents();
				for (let t = 0, n = this.interiorRings.length; t < n; t++) {
					let n = this.interiorRings[t].getSweepEvents();
					for (let t = 0, r = n.length; t < r; t++) e.push(n[t]);
				}
				return e;
			}
		}
		class J {
			constructor(e, t) {
				if (!Array.isArray(e)) throw Error("Input geometry is not a valid Polygon or MultiPolygon");
				try {
					typeof e[0][0][0] == "number" && (e = [e]);
				} catch {}
				this.polys = [], this.bbox = {
					ll: {
						x: Infinity,
						y: Infinity
					},
					ur: {
						x: -Infinity,
						y: -Infinity
					}
				};
				for (let t = 0, n = e.length; t < n; t++) {
					let n = new q(e[t], this);
					n.bbox.ll.x < this.bbox.ll.x && (this.bbox.ll.x = n.bbox.ll.x), n.bbox.ll.y < this.bbox.ll.y && (this.bbox.ll.y = n.bbox.ll.y), n.bbox.ur.x > this.bbox.ur.x && (this.bbox.ur.x = n.bbox.ur.x), n.bbox.ur.y > this.bbox.ur.y && (this.bbox.ur.y = n.bbox.ur.y), this.polys.push(n);
				}
				this.isSubject = t;
			}
			getSweepEvents() {
				let e = [];
				for (let t = 0, n = this.polys.length; t < n; t++) {
					let n = this.polys[t].getSweepEvents();
					for (let t = 0, r = n.length; t < r; t++) e.push(n[t]);
				}
				return e;
			}
		}
		class Y {
			static factory(e) {
				let t = [];
				for (let n = 0, r = e.length; n < r; n++) {
					let r = e[n];
					if (!r.isInResult() || r.ringOut) continue;
					let i = null, a = r.leftSE, o = r.rightSE, s = [a], c = a.point, l = [];
					for (; i = a, a = o, s.push(a), a.point !== c;) for (;;) {
						let e = a.getAvailableLinkedEvents();
						if (e.length === 0) {
							let e = s[0].point, t = s[s.length - 1].point;
							throw Error(`Unable to complete output ring starting at [${e.x}, ${e.y}]. Last matching segment found ends at [${t.x}, ${t.y}].`);
						}
						if (e.length === 1) {
							o = e[0].otherSE;
							break;
						}
						let n = null;
						for (let e = 0, t = l.length; e < t; e++) if (l[e].point === a.point) {
							n = e;
							break;
						}
						if (n !== null) {
							let e = l.splice(n)[0], r = s.splice(e.index);
							r.unshift(r[0].otherSE), t.push(new Y(r.reverse()));
							continue;
						}
						l.push({
							index: s.length,
							point: a.point
						});
						let r = a.getLeftmostComparator(i);
						o = e.sort(r)[0].otherSE;
						break;
					}
					t.push(new Y(s));
				}
				return t;
			}
			constructor(e) {
				this.events = e;
				for (let t = 0, n = e.length; t < n; t++) e[t].segment.ringOut = this;
				this.poly = null;
			}
			getGeom() {
				let e = this.events[0].point, t = [e];
				for (let n = 1, r = this.events.length - 1; n < r; n++) {
					let r = this.events[n].point, i = this.events[n + 1].point;
					I(r, e, i) !== 0 && (t.push(r), e = r);
				}
				if (t.length === 1) return null;
				let n = t[0], r = t[1];
				I(n, e, r) === 0 && t.shift(), t.push(t[0]);
				let i = this.isExteriorRing() ? 1 : -1, a = this.isExteriorRing() ? 0 : t.length - 1, o = this.isExteriorRing() ? t.length : -1, s = [];
				for (let e = a; e != o; e += i) s.push([t[e].x, t[e].y]);
				return s;
			}
			isExteriorRing() {
				if (this._isExteriorRing === void 0) {
					let e = this.enclosingRing();
					this._isExteriorRing = !e || !e.isExteriorRing();
				}
				return this._isExteriorRing;
			}
			enclosingRing() {
				return this._enclosingRing === void 0 && (this._enclosingRing = this._calcEnclosingRing()), this._enclosingRing;
			}
			_calcEnclosingRing() {
				let e = this.events[0];
				for (let t = 1, n = this.events.length; t < n; t++) {
					let n = this.events[t];
					U.compare(e, n) > 0 && (e = n);
				}
				let t = e.segment.prevInResult(), n = t ? t.prevInResult() : null;
				for (;;) {
					if (!t) return null;
					if (!n) return t.ringOut;
					if (n.ringOut !== t.ringOut) return n.ringOut.enclosingRing() === t.ringOut ? t.ringOut.enclosingRing() : t.ringOut;
					t = n.prevInResult(), n = t ? t.prevInResult() : null;
				}
			}
		}
		class X {
			constructor(e) {
				this.exteriorRing = e, e.poly = this, this.interiorRings = [];
			}
			addInterior(e) {
				this.interiorRings.push(e), e.poly = this;
			}
			getGeom() {
				let e = [this.exteriorRing.getGeom()];
				if (e[0] === null) return null;
				for (let t = 0, n = this.interiorRings.length; t < n; t++) {
					let n = this.interiorRings[t].getGeom();
					n !== null && e.push(n);
				}
				return e;
			}
		}
		class Z {
			constructor(e) {
				this.rings = e, this.polys = this._composePolys(e);
			}
			getGeom() {
				let e = [];
				for (let t = 0, n = this.polys.length; t < n; t++) {
					let n = this.polys[t].getGeom();
					n !== null && e.push(n);
				}
				return e;
			}
			_composePolys(e) {
				let t = [];
				for (let n = 0, r = e.length; n < r; n++) {
					let r = e[n];
					if (!r.poly) {
						if (r.isExteriorRing()) t.push(new X(r));
						else {
							let e = r.enclosingRing();
							e.poly || t.push(new X(e)), e.poly.addInterior(r);
						}
					}
				}
				return t;
			}
		}
		class Q {
			constructor(e) {
				let t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : G.compare;
				this.queue = e, this.tree = new c(t), this.segments = [];
			}
			process(e) {
				let t = e.segment, n = [];
				if (e.consumedBy) return e.isLeft ? this.queue.remove(e.otherSE) : this.tree.remove(t), n;
				let r = e.isLeft ? this.tree.add(t) : this.tree.find(t);
				if (!r) throw Error(`Unable to find segment #${t.id} [${t.leftSE.point.x}, ${t.leftSE.point.y}] -> [${t.rightSE.point.x}, ${t.rightSE.point.y}] in SweepLine tree.`);
				let i = r, a = r, o, s;
				for (; o === void 0;) i = this.tree.prev(i), i === null ? o = null : i.key.consumedBy === void 0 && (o = i.key);
				for (; s === void 0;) a = this.tree.next(a), a === null ? s = null : a.key.consumedBy === void 0 && (s = a.key);
				if (e.isLeft) {
					let r = null;
					if (o) {
						let e = o.getIntersection(t);
						if (e !== null && (t.isAnEndpoint(e) || (r = e), !o.isAnEndpoint(e))) {
							let t = this._splitSafely(o, e);
							for (let e = 0, r = t.length; e < r; e++) n.push(t[e]);
						}
					}
					let i = null;
					if (s) {
						let e = s.getIntersection(t);
						if (e !== null && (t.isAnEndpoint(e) || (i = e), !s.isAnEndpoint(e))) {
							let t = this._splitSafely(s, e);
							for (let e = 0, r = t.length; e < r; e++) n.push(t[e]);
						}
					}
					if (r !== null || i !== null) {
						let e = null;
						e = r === null ? i : i === null || U.comparePoints(r, i) <= 0 ? r : i, this.queue.remove(t.rightSE), n.push(t.rightSE);
						let a = t.split(e);
						for (let e = 0, t = a.length; e < t; e++) n.push(a[e]);
					}
					n.length > 0 ? (this.tree.remove(t), n.push(e)) : (this.segments.push(t), t.prev = o);
				} else {
					if (o && s) {
						let e = o.getIntersection(s);
						if (e !== null) {
							if (!o.isAnEndpoint(e)) {
								let t = this._splitSafely(o, e);
								for (let e = 0, r = t.length; e < r; e++) n.push(t[e]);
							}
							if (!s.isAnEndpoint(e)) {
								let t = this._splitSafely(s, e);
								for (let e = 0, r = t.length; e < r; e++) n.push(t[e]);
							}
						}
					}
					this.tree.remove(t);
				}
				return n;
			}
			_splitSafely(e, t) {
				this.tree.remove(e);
				let n = e.rightSE;
				this.queue.remove(n);
				let r = e.split(t);
				return r.push(n), e.consumedBy === void 0 && this.tree.add(e), r;
			}
		}
		let ee = typeof process < "u" && process.env.POLYGON_CLIPPING_MAX_QUEUE_SIZE || 1e6, te = typeof process < "u" && process.env.POLYGON_CLIPPING_MAX_SWEEPLINE_SEGMENTS || 1e6;
		class ne {
			run(e, t, n) {
				$.type = e, S.reset();
				let r = [new J(t, !0)];
				for (let e = 0, t = n.length; e < t; e++) r.push(new J(n[e], !1));
				if ($.numMultiPolys = r.length, $.type === "difference") {
					let e = r[0], t = 1;
					for (; t < r.length;) g(r[t].bbox, e.bbox) === null ? r.splice(t, 1) : t++;
				}
				if ($.type === "intersection") for (let e = 0, t = r.length; e < t; e++) {
					let t = r[e];
					for (let n = e + 1, i = r.length; n < i; n++) if (g(t.bbox, r[n].bbox) === null) return [];
				}
				let i = new c(U.compare);
				for (let e = 0, t = r.length; e < t; e++) {
					let t = r[e].getSweepEvents();
					for (let e = 0, n = t.length; e < n; e++) if (i.insert(t[e]), i.size > ee) throw Error("Infinite loop when putting segment endpoints in a priority queue (queue size too big).");
				}
				let a = new Q(i), o = i.size, s = i.pop();
				for (; s;) {
					let e = s.key;
					if (i.size === o) {
						let t = e.segment;
						throw Error(`Unable to pop() ${e.isLeft ? "left" : "right"} SweepEvent [${e.point.x}, ${e.point.y}] from segment #${t.id} [${t.leftSE.point.x}, ${t.leftSE.point.y}] -> [${t.rightSE.point.x}, ${t.rightSE.point.y}] from queue.`);
					}
					if (i.size > ee) throw Error("Infinite loop when passing sweep line over endpoints (queue size too big).");
					if (a.segments.length > te) throw Error("Infinite loop when passing sweep line over endpoints (too many sweep line segments).");
					let t = a.process(e);
					for (let e = 0, n = t.length; e < n; e++) {
						let n = t[e];
						n.consumedBy === void 0 && i.insert(n);
					}
					o = i.size, s = i.pop();
				}
				S.reset();
				let l = Y.factory(a.segments);
				return new Z(l).getGeom();
			}
		}
		let $ = new ne();
		return {
			union: function(e) {
				var t = [...arguments].slice(1);
				return $.run("union", e, t);
			},
			intersection: function(e) {
				var t = [...arguments].slice(1);
				return $.run("intersection", e, t);
			},
			xor: function(e) {
				var t = [...arguments].slice(1);
				return $.run("xor", e, t);
			},
			difference: function(e) {
				var t = [...arguments].slice(1);
				return $.run("difference", e, t);
			}
		};
	}));
})))(), 1);
function O(e, t) {
	let n = 256 * 2 ** t, r = Math.max(-85.0511, Math.min(85.0511, e[1])) * Math.PI / 180;
	return [(e[0] + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n];
}
function k(e, t) {
	let [n, r, i, a] = e, o = O([r, i], t), s = O([a, n], t);
	return {
		x0: Math.floor(o[0] / 256),
		y0: Math.floor(o[1] / 256),
		x1: Math.floor(s[0] / 256),
		y1: Math.floor(s[1] / 256)
	};
}
//#endregion
//#region src/context/genplan.ts
var A = "https://api-dshk.shaffofqurilish.uz/api", j = "dshk.shaffofqurilish.uz", M = 16, N = 13, P = 64, F = (e, t, n) => `${A}/genplan?z=${e}&x=${t}&y=${n}&country_id=0`, I = (e) => e.toLowerCase().replace(/[^a-z0-9]/g, ""), L = /* @__PURE__ */ new Set([
	"konservatsiya",
	"rekonstruksiya",
	"renovatsiya"
]), R = /^(qizilchiziq|kochavayol)/, z = (e) => R.test(I(e)), B = (e) => e.replace(/_/g, " ").replace(/\s+/g, " ").trim();
function V(e) {
	let t = /* @__PURE__ */ new Map();
	for (let [n, r] of Object.entries(e)) r != null && r !== "" && !t.has(I(n)) && t.set(I(n), r);
	let n = (...e) => {
		for (let n of e) {
			let e = t.get(n);
			if (typeof e == "string" && e.trim()) return e.trim();
			if (typeof e == "number" && Number.isFinite(e)) return String(e);
		}
	}, r = (e) => {
		for (let [n, r] of t) if (n.startsWith(e)) {
			let e = typeof r == "number" ? r : parseFloat(String(r).replace(",", "."));
			if (Number.isFinite(e) && e > 0) return e;
		}
	}, i = n("funksiya") ?? "", a = n("strategiya");
	!a && L.has(I(i)) && (a = i, i = ""), a &&= a.charAt(0).toUpperCase() + a.slice(1);
	let o = t.get("lastediteddate"), s = typeof o == "number" ? o : Number(o), c = Number.isFinite(s) && s > 0 ? s < 1e11 ? s * 1e3 : s : NaN, l = {
		fn: i,
		street: z(i),
		strategy: a,
		work: n("strategiyaishlarituri"),
		core: n("hudud"),
		floors: r("qavatlilik"),
		cover: r("qurilishmaydoniningyermaydon"),
		far: r("umumiymaydonningyermaydoniga"),
		ha: r("maydoni"),
		mahalla: n("mahallanomi"),
		district: n("district", "tumannomi"),
		region: n("regionname"),
		seismic: r("seysmologikzonasi"),
		status: n("holati"),
		term: n("muddati"),
		edited: Number.isFinite(c) ? new Date(c).toISOString().slice(0, 10) : void 0
	};
	for (let e of Object.keys(l)) l[e] === void 0 && delete l[e];
	return l;
}
var H = (e) => e.length > 1 && e[0][0] === e[e.length - 1][0] && e[0][1] === e[e.length - 1][1] ? e.slice(0, -1) : e;
function U(e, t, n, r) {
	let i = new E(new g(e)).layers.genplan;
	if (!i) return [];
	let a = 2 ** t, o = [];
	for (let e = 0; e < i.length; e++) {
		let s = i.feature(e);
		if (s.type !== 3) continue;
		let c = (e) => {
			let t = (n + e.x / s.extent) / a, i = (r + e.y / s.extent) / a;
			return [t * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * i))) * 180 / Math.PI];
		}, l = S(s.loadGeometry()).map((e) => e.map((e) => e.map(c))).filter((e) => e[0] && e[0].length >= 4);
		if (!l.length) continue;
		let u = s.properties, d = {};
		try {
			let e = JSON.parse(String(u.props_json ?? "{}"));
			e && typeof e == "object" && !Array.isArray(e) && (d = e);
		} catch {}
		let f = String(u.color ?? "");
		o.push({
			id: String(u.id ?? s.id ?? `${t}/${n}/${r}/${e}`),
			color: /^#[0-9a-f]{6}$/i.test(f) ? f.toUpperCase() : "#9A9A9A",
			raw: d,
			polys: l
		});
	}
	return o;
}
function W(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		let e = t.get(n.id);
		e ? e.push(n) : t.set(n.id, [n]);
	}
	let n = [];
	for (let [e, r] of t) {
		let t = r[0].polys;
		if (r.length > 1) try {
			t = D.default.union(...r.map((e) => e.polys));
		} catch {
			t = r.flatMap((e) => e.polys);
		}
		n.push({
			id: e,
			color: r[0].color,
			...V(r[0].raw),
			polys: t.map((e) => e.map(H))
		});
	}
	return n;
}
async function G(e, t = fetch, n = 16) {
	let r = n, i = k(e, r);
	for (; (i.x1 - i.x0 + 1) * (i.y1 - i.y0 + 1) > 64 && r > 13;) i = k(e, --r);
	let a = [];
	for (let e = i.x0; e <= i.x1; e++) for (let t = i.y0; t <= i.y1; t++) a.push({
		x: e,
		y: t
	});
	if (a.length > 64) throw Error("Bosh reja: hudud juda katta — radiusni kichraytiring");
	let o = [], s = 0, c = 0;
	if (await Promise.all(Array.from({ length: Math.min(6, a.length) }, async () => {
		for (let e = c++; e < a.length; e = c++) {
			let n = a[e];
			try {
				let e = await t(F(r, n.x, n.y));
				if (!e.ok) {
					s++;
					continue;
				}
				let i = new Uint8Array(await e.arrayBuffer());
				i.length && o.push(...U(i, r, n.x, n.y));
			} catch {
				s++;
			}
		}
	})), s === a.length) throw Error("Bosh reja maʼlumoti yuklanmadi");
	return {
		zones: W(o),
		tiles: a.length,
		failed: s,
		z: r,
		at: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
	};
}
var K = (e, t) => {
	let n = !1;
	for (let r = 0, i = t.length - 1; r < t.length; i = r++) t[r][1] > e[1] != t[i][1] > e[1] && e[0] < (t[i][0] - t[r][0]) * (e[1] - t[r][1]) / (t[i][1] - t[r][1]) + t[r][0] && (n = !n);
	return n;
};
function q(e, t) {
	let n = e.filter((e) => e.polys.some((e) => K(t, e[0]) && !e.slice(1).some((e) => K(t, e))));
	return n.find((e) => e.street) ?? n[0] ?? null;
}
var J = "Qizil chiziq — koʻcha koridori", Y = "Funksiya koʻrsatilmagan", X = (e) => e.street ? J : e.fn ? B(e.fn) : e.strategy ? B(e.strategy) : Y, Z = (e) => e.file === j;
function Q(e, t) {
	if (!e.zones.length) return null;
	let n = (e) => Math.round(e * 100) / 100, r = /* @__PURE__ */ new Map(), i = Infinity, a = Infinity, o = -Infinity, s = -Infinity, c = e.zones.map((e) => {
		let t = X(e), c = r.get(t);
		c ? c.n++ : r.set(t, {
			v: t,
			label: t,
			color: parseInt(e.color.slice(1), 16),
			on: !0,
			n: 1
		});
		for (let t of e.polys) for (let e of t[0]) e[0] < i && (i = e[0]), e[0] > o && (o = e[0]), e[1] < a && (a = e[1]), e[1] > s && (s = e[1]);
		let l = {
			zona: t,
			strategiya: e.strategy ?? null,
			ish_turi: e.work ? B(e.work) : null,
			hudud: e.core ? B(e.core) : null,
			qavat: e.floors ?? null,
			zichlik_foiz: e.cover ?? null,
			far: e.far ?? null,
			maydon_ga: e.ha == null ? null : n(e.ha),
			mahalla: e.mahalla ?? null,
			tuman: e.district ?? null,
			viloyat: e.region ?? null,
			seysmik_ball: e.seismic ?? null,
			holati: e.status ?? null,
			muddati: e.term ?? null,
			tahrir: e.edited ?? null
		}, u = {};
		for (let [e, t] of Object.entries(l)) t !== null && (u[e] = t);
		return {
			polys: e.polys,
			p: u
		};
	}), l = [...r.values()].sort((e, t) => e.v === "Qizil chiziq — koʻcha koridori" ? -1 : t.v === "Qizil chiziq — koʻcha koridori" ? 1 : t.n - e.n).slice(0, 40);
	return {
		features: c,
		meta: {
			name: t,
			kind: "yer",
			file: j,
			count: c.length,
			bbox: [
				i,
				a,
				o,
				s
			],
			visible: !0,
			opacity: .6,
			catField: "zona",
			cats: l,
			nameField: null,
			heightField: null,
			floorsField: null,
			colorBy: "toifa",
			color: 10132122,
			labels: !1
		}
	};
}
//#endregion
export { A as GENPLAN_API, P as GENPLAN_MAX_TILES, N as GENPLAN_MIN_Z, j as GENPLAN_SITE, M as GENPLAN_Z, Y as GP_NONE_LABEL, J as GP_STREET_LABEL, G as fetchGenplan, Q as genplanLayer, F as genplanUrl, q as gpAt, X as gpCat, V as gpInfo, B as gpLabel, Z as isGenplanLayer, z as isStreetFn, W as mergeGenplan, U as parseGenplanTile };
