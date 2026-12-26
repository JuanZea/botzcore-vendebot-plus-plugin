async (ask, spoken) => {
	// Zeller (WhatsApp Seller), por su propia API y desde su propia página: la llave de la sesión la usa la página y no sale de aquí. No se
	// abre ningún chat en su pantalla, así que nada de lo que se lee queda como leído, ni en su bandeja ni para el cliente.
	const key = (() => {
		try {
			return localStorage.getItem('auth_token');
		} catch {
			return null;
		}
	})();
	const its = (window.__plus ??= { rows: new Map(), names: null });
	class Wrong extends Error {}
	class Out extends Error {}
	const call = async (path, { method = 'GET', body, params } = {}) => {
		const to = new URL(`/api${path}`, location.origin);
		for (const [name, value] of Object.entries(params ?? {})) for (const one of [value].flat()) to.searchParams.append(Array.isArray(value) ? `${name}[]` : name, one);
		const form = body instanceof FormData;
		const got = await fetch(to, { method, headers: { Accept: 'application/json', Authorization: `Bearer ${key}`, ...(body && !form && { 'Content-Type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) }).catch(() => {
			throw new Wrong(method === 'GET' ? 'Zeller no contestó.' : 'Se cortó la conexión con Zeller.');
		});
		if (got.status === 401) throw new Out();
		const said = await got.json().catch(() => undefined);
		if (!got.ok || !said) {
			const why = Object.values(said?.errors ?? {}).flat()[0] ?? said?.message;
			// Lo que rechaza antes de tomarlo no salió; con un fallo suyo no se sabe.
			throw new Wrong(got.status < 500 ? `Zeller no lo dejó salir por este canal: ${why ?? `error ${got.status}`}` : `Zeller tuvo un fallo (${got.status}).`);
		}
		return said;
	};
	/** El negocio del que se habla: el que se ve en el panel la primera vez, y desde entonces ese, salvo que la persona cambie de negocio ahí. */
	const place = async () => {
		if (!its.me || Date.now() - its.me.at > 600_000) {
			const { data } = await call('/auth/me');
			its.me = { at: Date.now(), all: (data.businesses ?? []).map((one) => ({ id: one.id, name: one.name })) };
		}
		const { all } = its.me;
		if (!all.length) throw new Wrong('Esa cuenta de Zeller no tiene ningún negocio.');
		const shown = document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia?.state?.value?.business?.activeBusinessId ?? undefined;
		let kept = Number(localStorage.getItem('plus-negocio')) || undefined;
		const changed = shown !== undefined && its.shown !== undefined && shown !== its.shown;
		if (shown !== undefined) its.shown = shown;
		if (changed || !all.some((one) => one.id === kept)) {
			kept = all.some((one) => one.id === shown) ? shown : all[0].id;
			localStorage.setItem('plus-negocio', String(kept));
			its.rows.clear();
			its.names = its.since = undefined;
		}
		return kept;
	};
	/** Cómo se llama cada chat, y siempre igual: por su nombre se le busca. Si dos personas se llaman lo mismo, la segunda lleva el final de su número. */
	const called = (business, row) => {
		const at = `plus-nombres-${business}`;
		its.names ??= JSON.parse(localStorage.getItem(at) ?? '{}');
		const had = its.names[row.id];
		if (had) return had;
		const phone = String(row.contact_phone ?? '').replace(/^(\d{8,})$/, '+$1');
		const name = (row.contact_name ?? '').replace(/\s+/g, ' ').trim() || phone || `Chat ${row.id}`;
		const taken = Object.values(its.names).some((one) => one.toLowerCase() === name.toLowerCase());
		its.names[row.id] = taken ? `${name} · ${phone.slice(-4) || row.id}` : name;
		localStorage.setItem(at, JSON.stringify(its.names));
		return its.names[row.id];
	};
	const marks = { sent: 'enviado', delivered: 'entregado', read: 'leido' };
	const unsaid = ['draft', 'rejected', 'internal', 'cancelled'];
	const what = { image: 'Foto', audio: 'Nota de voz', video: 'Video', sticker: 'Sticker', document: 'Archivo', location: 'Ubicación', contacts: 'Contacto', order: 'Pedido del catálogo' };
	const textOf = (one) => {
		const about = one.metadata ?? {};
		const text = typeof one.content === 'string' ? one.content.trim() : '';
		switch (one.content_type) {
			case 'audio':
				return typeof about.transcription === 'string' ? about.transcription.trim() : '';
			case 'image':
			case 'video':
				return (about.caption ?? (/^\[?(imagen|image|foto|video)\]?$/i.test(text) ? '' : text) ?? '').trim();
			case 'sticker':
				return '';
			case 'document':
				return [about.filename ?? text ?? 'Archivo', about.caption].filter(Boolean).join(' · ');
			case 'location':
				return [about.name, about.address].filter(Boolean).join(', ') || text || 'Ubicación';
			case 'contacts': {
				const one = about.contacts?.[0];
				return [one?.name?.formatted_name ?? one?.name, one?.phone ?? one?.phones?.[0]?.phone].filter((it) => typeof it === 'string').join(' ') || text || 'Contacto';
			}
			default:
				return text || what[one.content_type] || '';
		}
	};
	const kinds = { audio: 'audio', image: 'photo', sticker: 'sticker', video: 'video', location: 'location', contacts: 'contact', document: 'other' };
	const told = (one) => !unsaid.includes(one.delivery_status) && one.content_type !== 'reaction';
	const raw = (one) => ({ id: `z${one.id}`, out: one.direction !== 'inbound', text: textOf(one), at: one.created_at, ...(kinds[one.content_type] && { kind: kinds[one.content_type] }), ...(one.direction !== 'inbound' && marks[one.delivery_status] && { got: marks[one.delivery_status] }) });

	/** La lista: entera al principio y cada cinco minutos, y entre medias solo lo que cambió. */
	const rows = async (business) => {
		const take = (all) => all.forEach((one) => its.rows.set(one.id, one));
		const path = `/businesses/${business}/conversations`;
		const whole = async () => {
			const got = await call(path, { params: { per_page: 60 } });
			its.rows.clear();
			take(got.data);
			[its.since, its.whole] = [got.meta?.server_time, Date.now()];
		};
		if (!its.since || Date.now() - its.whole > 300_000) return whole();
		// Lo enviado hace poco y aún sin leer: su marca cambia sin que cambie el chat.
		const waits = [...its.rows.values()].filter((one) => one.last_message?.direction !== 'inbound' && ['pending', 'sending', 'sent', 'delivered'].includes(one.last_message?.delivery_status) && Date.now() - Date.parse(one.last_message_at) < 900_000).slice(0, 20);
		const [news, marked] = await Promise.all([call(path, { params: { updated_since: its.since } }), waits.length ? call(path, { params: { ids: waits.map((one) => one.id) } }) : undefined]);
		if (news.meta?.truncated) return whole();
		take(marked?.data ?? []);
		take(news.data);
		its.since = news.meta?.server_time ?? its.since;
	};
	const real = (one) => !one.is_playground && !one.is_admin_channel;
	const find = async (business, name) => {
		const is = (one) => real(one) && called(business, one) === name;
		let row = [...its.rows.values()].find(is);
		if (!row) {
			const id = Object.entries(its.names ?? JSON.parse(localStorage.getItem(`plus-nombres-${business}`) ?? '{}')).find(([, one]) => one === name)?.[0];
			const digits = name.replace(/\D/g, '');
			const got = await call(`/businesses/${business}/conversations`, { params: id ? { ids: [id] } : { search: (digits.length > 6 ? digits.slice(-10) : name).slice(0, 64), per_page: 20 } });
			row = got.data.find(is) ?? (digits.length > 6 ? got.data.find((one) => real(one) && String(one.contact_phone).replace(/\D/g, '').endsWith(digits.slice(-10))) : undefined);
		}
		if (!row) throw new Wrong('Ese chat no está a la vista en Zeller.');
		return row;
	};
	const lettersOf = (file) =>
		new Promise((done, fail) => {
			const reader = new FileReader();
			reader.onload = () => done(String(reader.result));
			reader.onerror = () => fail(new Wrong('Ese archivo no se pudo leer.'));
			reader.readAsDataURL(file);
		});
	/** Un archivo de un mensaje. Su dirección va firmada: se pide por la misma página, que lo reenvía. */
	const bring = async (url) => {
		const { pathname, search } = new URL(url, location.origin);
		const got = pathname.startsWith('/api/') ? await fetch(pathname + search).catch(() => undefined) : undefined;
		return got?.ok ? got.blob() : undefined;
	};

	try {
		if (!key || location.pathname.startsWith('/login')) throw new Out();
		if (ask.does === 'state') {
			await place();
			return { state: 'ready' };
		}
		const business = await place();
		const path = `/businesses/${business}/conversations`;
		if (ask.does === 'chats') {
			await rows(business);
			const all = [...its.rows.values()].filter((one) => real(one) && one.last_message_at).sort((a, b) => Date.parse(b.last_message_at) - Date.parse(a.last_message_at)).slice(0, 80);
			return {
				chats: all.map((one) => {
					const last = one.last_message;
					const out = last && last.direction !== 'inbound';
					return { name: called(business, one), unread: one.unread_count ?? 0, time: one.last_message_at, tail: String(last?.id ?? ''), said: last && told(last) ? textOf(last) || what[last.content_type] || '' : '', ...(out && marks[last.delivery_status] && { got: marks[last.delivery_status] }) };
				})
			};
		}
		const row = await find(business, ask.chat);
		const at = `${path}/${row.id}/messages`;
		if (ask.does === 'read' || ask.does === 'past') {
			const all = [];
			let more = true;
			for (let before; more && all.length < (ask.does === 'past' ? 300 : 1); ) {
				const got = await call(at, { params: before ? { before_id: before } : {} });
				all.push(...got.data);
				more = !!got.meta?.has_more;
				before = got.meta?.next_before_id ?? got.data.at(-1)?.id;
				if (!got.data.length || !before) more = false;
			}
			const said = all.filter(told).reverse();
			const shown = ask.does === 'read' ? said.slice(-Math.max(1, ask.most ?? 20)) : said;
			// Las fotos y los stickers de lo último, en pequeño, hasta donde cabe en una respuesta.
			const pictures = {};
			let room = 650_000;
			for (const one of ask.does === 'read' ? shown.filter((it) => ['image', 'sticker'].includes(it.content_type)).slice(-6).reverse() : []) {
				const file = await bring(one.metadata?.preview_url ?? '');
				if (!file || !file.type.startsWith('image/') || file.size * 1.4 > room) continue;
				pictures[`z${one.id}`] = await lettersOf(file);
				room -= pictures[`z${one.id}`].length;
			}
			return { chat: { group: false, phone: row.contact_phone ? String(row.contact_phone).replace(/^(\d{8,})$/, '+$1') : '', messages: shown.map(raw), stickers: pictures, more } };
		}
		const idOf = (one) => Number(String(one ?? '').replace(/^z/, '')) || undefined;
		if (ask.does === 'listen') {
			const id = idOf(ask.id);
			if (its.sound?.id !== id) {
				const got = await call(`${at}/sync`, { params: { after_id: id - 1, through_id: id } });
				const file = await bring(got.data[0]?.metadata?.url ?? '');
				if (!file) throw new Wrong('Zeller ya no tiene ese audio.');
				const letters = await lettersOf(file);
				its.sound = { id, type: file.type || 'audio/ogg', data: letters.slice(letters.indexOf(',') + 1) };
			}
			const { type, data } = its.sound;
			return { type, size: data.length, data: data.slice(ask.from ?? 0, (ask.from ?? 0) + 600_000) };
		}
		if (ask.does !== 'send') throw new Wrong('Eso no se le pide a Zeller.');

		// Mandar. Fuera de las 24 horas WhatsApp solo admite plantillas, y las rechaza después de decir que sí: se mira antes.
		const { data: now } = await call(path, { params: { ids: [row.id] } });
		const chat = now[0] ?? row;
		const heard = chat.last_inbound_at ?? (chat.last_message?.direction === 'inbound' ? chat.last_message_at : chat.last_inbound_message?.created_at);
		if (heard && Date.now() - Date.parse(heard) > 86_400_000) throw new Wrong('Zeller no lo dejó salir por este canal: pasaron más de 24 horas desde su último mensaje, y WhatsApp solo admite una plantilla. Mándala desde Zeller.');
		const file = ask.file;
		const id = crypto.randomUUID();
		const to = idOf(ask.to);
		let body;
		let where = at;
		if (file) {
			let bytes = Uint8Array.from(atob(file.data), (one) => one.charCodeAt(0));
			let { name, type } = file;
			body = new FormData();
			if (/^audio\//i.test(type)) {
				try {
					({ bytes, type } = await spoken(bytes, type));
				} catch {
					throw new Wrong('Ese audio no se pudo preparar para WhatsApp.');
				}
				name = name.replace(/\.[^.]*$/, '') + (type === 'audio/mpeg' ? '.mp3' : '.ogg');
				where += '/send-audio';
				body.append('client_request_id', id);
				body.append('business_phone_number_id', chat.business_phone_number_id ?? '');
			} else if (/\.(pdf|txt|docx?|xlsx?|pptx?)$/i.test(name)) {
				where += '/send-document';
				if (ask.text?.trim()) body.append('caption', ask.text.trim().slice(0, 1024));
			} else throw new Wrong('Por este canal, Plus envía textos, audios y documentos: las fotos y los videos se mandan desde Zeller.');
			body.append('file', new File([bytes], name, { type }));
			if (to) body.append('replied_to_message_id', to);
		} else body = { content: ask.text, client_request_id: id, ...(to && { replied_to_message_id: to }) };
		if (ask.dry) return { sent: '' };
		// Para escribir hay que llevar el chat: con eso, la IA de Zeller deja de contestarle y no hablan dos a la vez.
		if (!['human', 'supervision', 'admin'].includes(chat.status)) await call(`${path}/${row.id}/take`, { method: 'POST' });
		const { data: made } = await call(where, { method: 'POST', body });
		// Queda registrado enseguida y sale un momento después: se espera a saber si WhatsApp lo tomó.
		for (let nth = 0; nth < 30; nth++) {
			await new Promise((done) => setTimeout(done, nth < 6 ? 250 : 500));
			const got = await call(`${at}/sync`, { params: { after_id: made.id - 1, through_id: made.id } }).catch(() => undefined);
			const one = got?.data?.[0];
			if (one && marks[one.delivery_status]) break;
			if (one && ['failed', 'cancelled'].includes(one.delivery_status)) throw new Wrong(`WhatsApp no lo dejó salir por este canal: ${one.delivery_error ?? 'no dijo por qué'}`);
			if (one?.delivery_status === 'uncertain') throw new Error('sin confirmar');
		}
		its.since && its.rows.delete(row.id);
		return { sent: `z${made.id}` };
	} catch (wrong) {
		if (wrong instanceof Out) return ask.does === 'state' ? { state: 'login' } : { wrong: 'Inicia sesión en Zeller.' };
		if (ask.does === 'state' && wrong instanceof Wrong && !/negocio/.test(wrong.message)) return { state: 'loading' };
		return { wrong: wrong instanceof Wrong ? wrong.message : ask.does === 'send' ? 'No se sabe si salió: míralo en Zeller.' : 'No se pudo leer eso en Zeller.' };
	}
}
