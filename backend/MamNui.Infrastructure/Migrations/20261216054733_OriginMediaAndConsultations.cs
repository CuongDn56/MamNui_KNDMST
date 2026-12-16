using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MamNui.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OriginMediaAndConsultations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Consultations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ProductId = table.Column<int>(type: "int", nullable: false),
                    CustomerId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Question = table.Column<string>(type: "nvarchar(1200)", maxLength: 1200, nullable: false),
                    Reply = table.Column<string>(type: "nvarchar(1600)", maxLength: 1600, nullable: true),
                    RepliedByStaff = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Consultations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Consultations_AspNetUsers_CustomerId",
                        column: x => x.CustomerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Consultations_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "OriginVideos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ProductId = table.Column<int>(type: "int", nullable: true),
                    ProducerId = table.Column<int>(type: "int", nullable: true),
                    IsReference = table.Column<bool>(type: "bit", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(140)", maxLength: 140, nullable: false),
                    Url = table.Column<string>(type: "nvarchar(600)", maxLength: 600, nullable: true),
                    ArticleUrl = table.Column<string>(type: "nvarchar(600)", maxLength: 600, nullable: true),
                    PhotoCredit = table.Column<string>(type: "nvarchar(220)", maxLength: 220, nullable: true),
                    OcopStars = table.Column<int>(type: "int", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OriginVideos", x => x.Id);
                    table.CheckConstraint("CK_OriginVideos_Target", "([ProductId] IS NULL AND [ProducerId] IS NOT NULL) OR ([ProductId] IS NOT NULL AND [ProducerId] IS NULL)");
                    table.ForeignKey(
                        name: "FK_OriginVideos_Producers_ProducerId",
                        column: x => x.ProducerId,
                        principalTable: "Producers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OriginVideos_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Consultations_CustomerId_Id",
                table: "Consultations",
                columns: new[] { "CustomerId", "Id" });

            migrationBuilder.CreateIndex(
                name: "IX_Consultations_ProductId",
                table: "Consultations",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_OriginVideos_ProducerId_IsReference",
                table: "OriginVideos",
                columns: new[] { "ProducerId", "IsReference" },
                unique: true,
                filter: "[ProducerId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_OriginVideos_ProductId_IsReference",
                table: "OriginVideos",
                columns: new[] { "ProductId", "IsReference" },
                unique: true,
                filter: "[ProductId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Consultations");

            migrationBuilder.DropTable(
                name: "OriginVideos");
        }
    }
}
