# Terra CAR na Oracle Cloud Always Free

Use uma instância **VM.Standard.A1.Flex** com Ubuntu Arm64, até 2 OCPUs e 12 GB de RAM dentro da franquia verificada da conta. Dimensione o volume de inicialização ou um volume de dados para a coleta, o banco e os arquivos temporários, considerando os demais volumes da conta. Uma VM com 150 GB de disco é um ponto de partida para a ingestão de perímetros. Meça o consumo com as edições e temas efetivamente disponíveis antes de acrescentar histórico. Confirme no console a elegibilidade Always Free, a região e o custo antes de criar os recursos.

## Publicar

- Na OCI, permita TCP 80 e 443 para o público. Limite TCP 22 ao endereço administrativo. Repita essas regras no firewall do sistema. PostgreSQL e a aplicação ficam na rede interna do Compose.
- Aponte um registro DNS A para o IPv4 público. Instale Docker Engine, o complemento Docker Compose e Git na VM.
- Faça checkout da branch `atlas-postgis` e execute na raiz. O arquivo de ambiente fica com acesso restrito. A senha hexadecimal pode ser usada diretamente na URL PostgreSQL.

```sh
umask 077
printf 'APP_DOMAIN=%s\nPOSTGRES_PASSWORD=%s\n' 'atlas.seu-dominio.example' "$(openssl rand -hex 32)" > .env.oci
docker compose --env-file .env.oci -f infra/docker-compose.oci.yml up -d --build
```

Caddy emite e renova HTTPS para o domínio configurado. A VM serve a SPA e a API no mesmo domínio, inclusive os links diretos do Atlas. Os volumes nomeados preservam o banco e os certificados entre recriações de contêiner. Mantenha backups fora da VM.

## Confirmar MVT

```sh
docker compose --env-file .env.oci -f infra/docker-compose.oci.yml exec -T postgis \
  psql -v ON_ERROR_STOP=1 -U terracar -d terracar <<'SQL'
SELECT postgis_full_version();
SELECT octet_length(ST_AsMVT(tile,'teste')) > 0 AS mvt_ok
FROM (SELECT ST_AsMVTGeom(ST_SetSRID(ST_MakePoint(0,0),3857),ST_TileEnvelope(0,0,0)) geom) tile;
SQL
```

## Ingerir perímetros das 27 UFs

Na raiz da cópia na VM, execute a coleta em uma sessão persistente. O volume do host mantém a coleta mesmo após o contêiner terminar.

```sh
mkdir -p .car-staging/nacional
docker compose --env-file .env.oci -f infra/docker-compose.oci.yml run --rm --no-deps \
  --user "$(id -u):$(id -g)" \
  -v "$PWD/.car-staging/nacional:/staging" app node scripts/download-sicar-wfs.mts /staging
docker compose --env-file .env.oci -f infra/docker-compose.oci.yml run --rm \
  -v "$PWD/.car-staging/nacional:/staging:ro" app node scripts/import-car.mts /staging/manifest.json
```

Repita o mesmo comando para retomar uma coleta interrompida. O coletor reaproveita UFs concluídas e reinicia a UF incompleta. A importação retoma os pares UF/tema já concluídos para o mesmo manifesto. O catálogo só passa a mostrar a edição após concluir todos os pares e gerar os agregados de densidade.

Para APP, reserva legal e remanescentes, obtenha as geometrias públicas pelo SICAR ou pelo órgão estadual e use o formato de manifesto descrito em [Base geoespacial do CAR](CAR.md). Cada manifesto deve representar uma edição com procedência conhecida. A data da coleta WFS identifica o período de extração, e a disponibilidade de períodos históricos depende das fontes.

Depois de carregar, confira `/atlas` e `/api/v1/car/catalog`. Conte as UFs do tema imóveis, confira os temas por UF e compare as contagens com o manifesto. Teste um tile dentro da cobertura, uma consulta por polígono e a equivalência dos identificadores exportados.
