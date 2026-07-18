using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;
using SaaSify.Api.MultiTenancy;

namespace SaaSify.Api.Data;

public class TenantRlsInterceptor : DbConnectionInterceptor
{
    private readonly ITenantContext _tenantContext;

    public TenantRlsInterceptor(ITenantContext tenantContext)
    {
        _tenantContext = tenantContext;
    }

    public override void ConnectionOpened(
        DbConnection connection,
        ConnectionEndEventData eventData)
    {
        SetTenantSessionVariable(connection);
        base.ConnectionOpened(connection, eventData);
    }

    public override async Task ConnectionOpenedAsync(
        DbConnection connection,
        ConnectionEndEventData eventData,
        CancellationToken cancellationToken = default)
    {
        await SetTenantSessionVariableAsync(connection, cancellationToken);
        await base.ConnectionOpenedAsync(connection, eventData, cancellationToken);
    }

    private void SetTenantSessionVariable(DbConnection connection)
    {
        using var command = connection.CreateCommand();
        if (_tenantContext.TenantId.HasValue)
        {
            command.CommandText = $"SET app.current_tenant_id = '{_tenantContext.TenantId.Value}';";
        }
        else
        {
            command.CommandText = "RESET app.current_tenant_id;";
        }
        command.ExecuteNonQuery();
    }

    private async Task SetTenantSessionVariableAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        using var command = connection.CreateCommand();
        if (_tenantContext.TenantId.HasValue)
        {
            command.CommandText = $"SET app.current_tenant_id = '{_tenantContext.TenantId.Value}';";
        }
        else
        {
            command.CommandText = "RESET app.current_tenant_id;";
        }
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}
