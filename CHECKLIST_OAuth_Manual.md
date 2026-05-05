# Checklist — Verificação Manual OAuth (Browser)

> Executar após ter credenciais Google e GitHub configuradas no `.env.local`
> e o servidor a correr (`npm run dev`)

## Pré-requisitos

- [ ] `npx tsx scripts/verify-oauth-env.ts` — sem erros críticos
- [ ] `NEXT_PUBLIC_GOOGLE_ENABLED=true` e/ou `NEXT_PUBLIC_GITHUB_ENABLED=true`
- [ ] Servidor a correr: http://localhost:20128

---

## Fluxo Google OAuth

- [ ] 1. Abre http://localhost:20128/login
- [ ] 2. Verifica que o botão "Continuar com Google" aparece
- [ ] 3. Clica no botão
- [ ] 4. Redireccionado para accounts.google.com ✓
- [ ] 5. Selecciona a conta Google (deve ser um test user configurado no Google Console)
- [ ] 6. Redireccionado para http://localhost:20128/api/auth/google/callback ✓
- [ ] 7. Redireccionado para o dashboard ✓
- [ ] 8. Na aba Settings > Users: verifica que o utilizador aparece com role `admin` (primeiro login)
- [ ] 9. Clica Logout — redireccionado para /login ✓
- [ ] 10. Faz login novamente — desta vez role mantém-se como `admin` ✓

## Fluxo GitHub OAuth

- [ ] 1. Abre http://localhost:20128/login
- [ ] 2. Verifica que o botão "Continuar com GitHub" aparece
- [ ] 3. Clica no botão
- [ ] 4. Redireccionado para github.com/login/oauth/authorize ✓
- [ ] 5. Autoriza a aplicação
- [ ] 6. Redireccionado para http://localhost:20128/api/auth/github/callback ✓
- [ ] 7. Redireccionado para o dashboard ✓
- [ ] 8. Na aba Settings > Users: verifica que o utilizador aparece ✓

## Verificações de Segurança

- [ ] Aceder directamente a http://localhost:20128/dashboard sem login → redireccionado para /login ✓
- [ ] Aceder a http://localhost:20128/api/admin/users sem login → resposta 401/403 ✓
- [ ] Token JWT não aparece em `localStorage` ou URL (deve estar em cookie HttpOnly) ✓

## Erros Comuns

| Erro                          | Causa                                 | Solução                                                     |
| ----------------------------- | ------------------------------------- | ----------------------------------------------------------- |
| `redirect_uri_mismatch`       | URI no Google Console não corresponde | Adicionar `http://localhost:20128/api/auth/google/callback` |
| `bad_verification_code`       | GitHub - code expirou                 | Tentar novamente                                            |
| `401 invalid_client`          | Client ID/Secret errado               | Verificar `.env.local`                                      |
| Botões OAuth não aparecem     | `NEXT_PUBLIC_*_ENABLED` não é `true`  | Reiniciar servidor após alterar `.env.local`                |
| Redireccionado mas sem sessão | `JWT_SECRET` não configurado          | Correr `npx tsx scripts/setup-oauth-env.ts`                 |
