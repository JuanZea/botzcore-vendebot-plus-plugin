async (bytes, type) => {
	// Una grabación, como WhatsApp quiere los audios: Opus en OGG. Lo que graban los navegadores es MP4 por trozos o WebM, y eso lo rechaza.
	// Lo que ya es OGG o MP3 se deja como está.
	if (/^audio\/(ogg|mpeg)/i.test(type)) return { bytes, type: /ogg/i.test(type) ? 'audio/ogg; codecs=opus' : 'audio/mpeg' };
	const rate = 48000;
	const heard = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
	const sound = new Float32Array(heard.length);
	for (let nth = 0; nth < heard.numberOfChannels; nth++) heard.getChannelData(nth).forEach((one, at) => (sound[at] += one / heard.numberOfChannels));

	const packets = [];
	let head, wrong;
	const coder = new AudioEncoder({
		output: (chunk, about) => {
			const its = new Uint8Array(chunk.byteLength);
			chunk.copyTo(its);
			packets.push(its);
			const said = about?.decoderConfig?.description;
			if (said && !head) head = new Uint8Array(said.buffer ? said.buffer.slice(said.byteOffset, said.byteOffset + said.byteLength) : said);
		},
		error: (why) => (wrong = why)
	});
	coder.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: 1, bitrate: 32000, opus: { frameDuration: 20000, application: 'voip' } });
	const frame = 960;
	for (let at = 0; at < sound.length; at += frame) {
		const data = new Float32Array(frame);
		data.set(sound.subarray(at, at + frame));
		const one = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: frame, numberOfChannels: 1, timestamp: Math.round((at / rate) * 1e6), data });
		coder.encode(one);
		one.close();
	}
	await coder.flush();
	coder.close();
	if (wrong || !packets.length) throw wrong ?? new Error('vacía');

	const text = (said) => new TextEncoder().encode(said);
	if (!head || String.fromCharCode(...head.subarray(0, 8)) !== 'OpusHead') {
		head = new Uint8Array(19);
		head.set(text('OpusHead'));
		const view = new DataView(head.buffer);
		view.setUint8(8, 1);
		view.setUint8(9, 1);
		view.setUint16(10, 312, true);
		view.setUint32(12, rate, true);
	}
	const skip = head[10] | (head[11] << 8);
	const tags = new Uint8Array(20);
	tags.set(text('OpusTags'));
	tags[8] = 4;
	tags.set(text('plus'), 12);

	const table = Array.from({ length: 256 }, (_, at) => {
		let sum = at << 24;
		for (let bit = 0; bit < 8; bit++) sum = sum & 0x80000000 ? (sum << 1) ^ 0x04c11db7 : sum << 1;
		return sum >>> 0;
	});
	const pages = [];
	const page = (its, flags, upTo) => {
		const laces = its.flatMap((one) => [...Array(Math.floor(one.length / 255)).fill(255), one.length % 255]);
		const body = its.reduce((sum, one) => sum + one.length, 0);
		const out = new Uint8Array(27 + laces.length + body);
		const view = new DataView(out.buffer);
		out.set(text('OggS'));
		out[5] = flags;
		view.setBigUint64(6, BigInt(upTo), true);
		view.setUint32(14, 0x706c7573, true);
		view.setUint32(18, pages.length, true);
		out[26] = laces.length;
		out.set(laces, 27);
		let at = 27 + laces.length;
		for (const one of its) out.set(one, at), (at += one.length);
		let sum = 0;
		for (const byte of out) sum = ((sum << 8) ^ table[((sum >>> 24) ^ byte) & 255]) >>> 0;
		view.setUint32(22, sum, true);
		pages.push(out);
	};
	page([head], 2, 0);
	page([tags], 0, 0);
	for (let at = 0; at < packets.length; at += 50) {
		const last = at + 50 >= packets.length;
		page(packets.slice(at, at + 50), last ? 4 : 0, last ? skip + sound.length : (at + 50) * frame);
	}
	const whole = new Uint8Array(pages.reduce((sum, one) => sum + one.length, 0));
	let at = 0;
	for (const one of pages) whole.set(one, at), (at += one.length);
	return { bytes: whole, type: 'audio/ogg; codecs=opus' };
}
