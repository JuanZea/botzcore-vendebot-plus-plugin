<script lang="ts">
	import type { Talk } from '../../kit.ts';

	// Con quién es una conversación que vino de un canal: su foto, si el plugin la dio, o sus iniciales; y en una
	// esquina, la marca del canal por el que escribe.
	let { via, size = 34 }: { via: NonNullable<Talk['via']>; size?: number } = $props();

	/** Sus iniciales, de su nombre; de un número, sus dos últimas cifras. */
	const initials = $derived.by(() => {
		const words = via.name.trim().split(/\s+/).filter((word) => /\p{L}/u.test(word));
		if (words.length) return (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase();
		return via.name.replace(/\D/g, '').slice(-2) || '?';
	});
	// Una foto que ya no carga deja sus iniciales.
	let broken = $state(false);
	$effect(() => {
		void via.photo;
		broken = false;
	});
</script>

<span class="who" style:--size="{size}px">
	{#if via.photo && !broken}
		<img class="face" src={via.photo} alt="" width={size} height={size} onerror={() => (broken = true)} />
	{:else}
		<span class="face letters" aria-hidden="true">{initials}</span>
	{/if}
	<img class="mark" src={via.icon} alt="" title={via.label} />
</span>

<style>
	.who {
		position: relative;
		display: block;
		flex: none;
		width: var(--size);
		height: var(--size);
	}

	.face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		object-fit: cover;
	}

	.letters {
		background: color-mix(in oklab, var(--color-ink) 10%, transparent);
		color: var(--color-muted);
		font-size: calc(var(--size) * 0.38);
		font-weight: 600;
	}

	/* La marca del canal, en la esquina, sobre un borde del color del fondo que la separa de la foto. */
	.mark {
		position: absolute;
		right: -0.125rem;
		bottom: -0.125rem;
		width: 42%;
		height: 42%;
		padding: 1px;
		border-radius: 50%;
		background: var(--color-card);
	}
</style>
