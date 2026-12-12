import { useApp } from "../state/AppContext";
import { api } from "../lib/api";
import { Button } from "../components/ui";
import { LoaderInstallerCard } from "../components/LoaderInstallerCard";
import { LoaderRecommendationCard } from "../components/LoaderRecommendationCard";
import { t } from "../lib/i18n";




export function LoadersPage() {
  const { setPage } = useApp();

  return (
    <div className="page">
      <div className="toolbar">
        <div>
          <h2>{t("模组加载器")}</h2>
        </div>
        <Button size="sm" onClick={() => setPage("versions")}>
          {t("管理版本")}</Button>
      </div>

      <LoaderRecommendationCard />

      <LoaderInstallerCard
        kind="fabric"
        title="Fabric"
        description={t("轻量、更新快")}
        metaHost="meta.fabricmc.net"
        stableKnown
        installedPrefix="fabric-loader-"
        listLoaders={api.listFabricLoaders}
        install={api.installFabric}
      />

      <LoaderInstallerCard
        kind="quilt"
        title="Quilt"
        description={t("Fabric 的衍生版")}
        metaHost="meta.quiltmc.org"
        stableKnown={false}
        verified
        installedPrefix="quilt-loader-"
        listLoaders={api.listQuiltLoaders}
        install={api.installQuilt}
      />

    </div>
  );
}
